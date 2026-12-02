import Foundation

/// Bring-your-own-key AI providers. Same table, endpoints and request shapes as the PWA's vendor/qwerty-ai/qwerty-ai.js
/// (checked against each provider's docs, November 2026). Requests go straight from the device to the provider; the
/// person's key is only ever sent to that provider. No SDKs.
enum AIProvider: String, CaseIterable, Identifiable, Codable, Sendable {
    case openai, gemini, anthropic, mistral, cloudflare, ollama, xai, meta, voyage
    var id: String { rawValue }
    enum Kind: Sendable { case openai, gemini, anthropic, ollama, voyage }

    var name: String {
        switch self {
        case .openai: "OpenAI"
        case .gemini: "Google Gemini"
        case .anthropic: "Anthropic (Claude)"
        case .mistral: "Mistral AI"
        case .cloudflare: "Cloudflare Workers AI"
        case .ollama: "Ollama"
        case .xai: "xAI (Grok)"
        case .meta: "Meta (Llama API)"
        case .voyage: "Voyage AI"
        }
    }
    var kind: Kind {
        switch self {
        case .gemini: .gemini
        case .anthropic: .anthropic
        case .ollama: .ollama
        case .voyage: .voyage
        default: .openai
        }
    }
    var base: String {
        switch self {
        case .openai: "https://api.openai.com/v1"
        case .gemini: "https://generativelanguage.googleapis.com/v1beta"
        case .anthropic: "https://api.anthropic.com/v1"
        case .mistral: "https://api.mistral.ai/v1"
        case .cloudflare: "https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1"
        case .ollama: "http://localhost:11434"
        case .xai: "https://api.x.ai/v1"
        case .meta: "https://api.llama.com/compat/v1"
        case .voyage: "https://api.voyageai.com/v1"
        }
    }
    /// Default embedding model; nil = no embeddings API. xAI lists its embedding models per account.
    var embedDefault: String? {
        switch self {
        case .openai: "text-embedding-3-small"
        case .gemini: "gemini-embedding-001"
        case .mistral: "mistral-embed"
        case .cloudflare: "@cf/baai/bge-m3"
        case .ollama: "embeddinggemma"
        case .voyage: "voyage-3.5"
        case .xai: ""
        case .anthropic, .meta: nil
        }
    }
    var hasEmbeddings: Bool { embedDefault != nil }
    var embedOnly: Bool { self == .voyage }
    var needsKey: Bool { self != .ollama }
    var needsAccount: Bool { self == .cloudflare }
    var takesURL: Bool { self == .ollama }
    var keyHint: String {
        switch self {
        case .openai: "sk-…"
        case .gemini: "AIza…"
        case .anthropic: "sk-ant-…"
        case .xai: "xai-…"
        case .voyage: "pa-…"
        case .cloudflare: "API token with Workers AI access"
        default: "API key"
        }
    }
    var site: String {
        switch self {
        case .openai: "platform.openai.com/api-keys"
        case .gemini: "aistudio.google.com/apikey"
        case .anthropic: "platform.claude.com"
        case .mistral: "console.mistral.ai"
        case .cloudflare: "dash.cloudflare.com"
        case .ollama: "ollama.com"
        case .xai: "console.x.ai"
        case .meta: "llama.developer.meta.com"
        case .voyage: "dashboard.voyageai.com"
        }
    }
    var note: String? {
        switch self {
        case .anthropic: "Anthropic has no embedding model; it suggests Voyage AI."
        case .meta: "The Llama API has no embeddings."
        case .ollama: "Runs on your own computer or server."
        case .voyage: "Embeddings only. Anthropic’s suggested partner for embeddings."
        default: nil
        }
    }
}

enum Translator: String, CaseIterable, Identifiable, Codable, Sendable {
    case qwerty, deepl, libre, ai
    var id: String { rawValue }
    var name: String {
        switch self {
        case .qwerty: "qwerty."
        case .deepl: "DeepL"
        case .libre: "LibreTranslate"
        case .ai: "Your AI assistant"
        }
    }
}

/// What the vault keeps for each provider (same JSON keys as the PWA, so one vault serves both).
struct ProviderConfig: Codable, Hashable, Sendable {
    var key: String?
    var account: String?
    var url: String?
    var model: String?
    var embedModel: String?
}
struct TranslatorConfig: Codable, Hashable, Sendable { var key: String?; var url: String? }
struct ModelList: Sendable { var chat: [String] = []; var embed: [String] = [] }

struct AIError: LocalizedError, Sendable {
    enum Code: Sendable { case setup, connect, timeout, key, limit, model, http }
    let code: Code
    let message: String
    var errorDescription: String? { message }
}

enum AIClient {
    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral          // no cookies, no cache
        c.timeoutIntervalForRequest = 45
        return URLSession(configuration: c)
    }()

    private static func base(_ p: AIProvider, _ c: ProviderConfig) throws -> String {
        var b = p.takesURL ? (c.url?.isEmpty == false ? c.url! : p.base) : p.base
        while b.hasSuffix("/") { b.removeLast() }
        if p.needsAccount {
            guard let a = c.account?.trimmingCharacters(in: .whitespaces), !a.isEmpty else { throw AIError(code: .setup, message: "Add your Cloudflare account ID.") }
            b = b.replacingOccurrences(of: "{account}", with: a.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? a)
        }
        return b
    }
    private static func request(_ p: AIProvider, _ c: ProviderConfig, _ url: String, body: [String: Any]?) throws -> URLRequest {
        guard let u = URL(string: url) else { throw AIError(code: .setup, message: "That address isn’t valid.") }
        var r = URLRequest(url: u); r.httpMethod = body == nil ? "GET" : "POST"
        r.setValue("application/json", forHTTPHeaderField: "content-type")
        let key = c.key?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if p.needsKey && key.isEmpty { throw AIError(code: .setup, message: "Add your \(p.name) key.") }
        switch p.kind {
        case .anthropic: r.setValue(key, forHTTPHeaderField: "x-api-key"); r.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")
        case .gemini: r.setValue(key, forHTTPHeaderField: "x-goog-api-key")
        default: if !key.isEmpty { r.setValue("Bearer \(key)", forHTTPHeaderField: "authorization") }
        }
        if let body { r.httpBody = try JSONSerialization.data(withJSONObject: body) }
        if p == .ollama { r.timeoutInterval = 120 }
        return r
    }
    private static func send(_ name: String, _ r: URLRequest) async throws -> [String: Any] {
        let data: Data, resp: URLResponse
        do { (data, resp) = try await session.data(for: r) }
        catch let e as URLError where e.code == .timedOut { throw AIError(code: .timeout, message: "\(name) took too long to answer.") }
        catch { throw AIError(code: .connect, message: "Couldn’t reach \(name).") }
        let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        let status = (resp as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let msg = ((obj["error"] as? [String: Any])?["message"] as? String) ?? (obj["error"] as? String) ?? (obj["message"] as? String) ?? ""
            let code: AIError.Code = status == 401 || status == 403 ? .key : status == 429 ? .limit : status == 404 ? .model : .http
            let head = code == .key ? "\(name) didn’t accept the key." : code == .limit ? "\(name): rate limit or no credit left." : "\(name) error \(status)."
            throw AIError(code: code, message: msg.isEmpty ? head : head + " " + String(msg.prefix(200)))
        }
        return obj
    }

    private static func isChat(_ n: String) -> Bool { n.range(of: "embed|whisper|tts|audio|realtime|transcri|dall-e|image|imagen|moderation|search|computer-use|davinci|babbage|guard|rerank|veo|lyria|aqa", options: [.regularExpression, .caseInsensitive]) == nil }

    /// Lists models with the key (no tokens spent), so new models show up without an app update.
    static func models(_ p: AIProvider, _ c: ProviderConfig) async throws -> ModelList {
        var m = ModelList()
        switch p.kind {
        case .gemini:
            let b = try await send(p.name, request(p, c, try base(p, c) + "/models?pageSize=1000", body: nil))
            for x in b["models"] as? [[String: Any]] ?? [] {
                let n = (x["name"] as? String ?? "").replacingOccurrences(of: "models/", with: ""), g = x["supportedGenerationMethods"] as? [String] ?? []
                if g.contains("generateContent") && isChat(n) { m.chat.append(n) }
                if g.contains("embedContent") { m.embed.append(n) }
            }
        case .ollama:
            let b = try await send(p.name, request(p, c, try base(p, c) + "/api/tags", body: nil))
            for x in b["models"] as? [[String: Any]] ?? [] { if let n = x["name"] as? String { if n.range(of: "embed|bge|minilm|nomic|e5|gte", options: .regularExpression) != nil { m.embed.append(n) } else { m.chat.append(n) } } }
        case .voyage:
            m.embed = ["voyage-3.5", "voyage-3.5-lite", "voyage-3-large", "voyage-multilingual-2"]
        default:
            if p == .cloudflare {
                let root = "https://api.cloudflare.com/client/v4/accounts/\(c.account ?? "")/ai/models/search?per_page=100&task="
                let ra = try request(p, c, root + "Text%20Generation", body: nil), re = try request(p, c, root + "Text%20Embeddings", body: nil)
                async let a = send(p.name, ra)
                async let e = send(p.name, re)
                m.chat = (try await a)["result"].flatMap { $0 as? [[String: Any]] }?.compactMap { $0["name"] as? String } ?? []
                m.embed = (try await e)["result"].flatMap { $0 as? [[String: Any]] }?.compactMap { $0["name"] as? String } ?? []
            } else {
                let b = try await send(p.name, request(p, c, try base(p, c) + "/models", body: nil))
                for x in (b["data"] as? [[String: Any]]) ?? (b["models"] as? [[String: Any]]) ?? [] {
                    guard let n = (x["id"] as? String) ?? (x["name"] as? String) else { continue }
                    if n.localizedCaseInsensitiveContains("embed") { m.embed.append(n) } else if isChat(n) { m.chat.append(n) }
                }
                if p == .xai { m.embed = ((try? await send(p.name, request(p, c, try base(p, c) + "/embedding-models", body: nil)))?["models"] as? [[String: Any]] ?? []).compactMap { $0["id"] as? String } }
                if !p.hasEmbeddings { m.embed = [] }
            }
        }
        return ModelList(chat: Array(Set(m.chat)).sorted(), embed: Array(Set(m.embed)).sorted())
    }
    /// A sensible first choice: a fast, inexpensive model. People can pick another.
    static func pickChat(_ list: [String]) -> String {
        let fast = "haiku|mini|flash|small|lite|luna|terra|8b|scout|fast"
        return list.first { $0.range(of: fast, options: [.regularExpression, .caseInsensitive]) != nil && $0.range(of: "preview|exp", options: .regularExpression) == nil }
            ?? list.first { $0.range(of: fast, options: [.regularExpression, .caseInsensitive]) != nil } ?? list.first ?? ""
    }

    static func chat(_ p: AIProvider, _ c: ProviderConfig, system: String, user: String, max: Int = 800) async throws -> String {
        guard !p.embedOnly else { throw AIError(code: .setup, message: "\(p.name) only makes embeddings.") }
        guard let model = c.model, !model.isEmpty else { throw AIError(code: .setup, message: "Pick a model for \(p.name).") }
        let b = try base(p, c)
        switch p.kind {
        case .anthropic:
            let o = try await send(p.name, request(p, c, b + "/messages", body: ["model": model, "max_tokens": max, "system": system, "messages": [["role": "user", "content": user]]]))
            return (o["content"] as? [[String: Any]] ?? []).filter { $0["type"] as? String == "text" }.compactMap { $0["text"] as? String }.joined().trimmingCharacters(in: .whitespacesAndNewlines)
        case .gemini:
            let o = try await send(p.name, request(p, c, b + "/models/\(model):generateContent", body: ["systemInstruction": ["parts": [["text": system]]], "contents": [["role": "user", "parts": [["text": user]]]], "generationConfig": ["maxOutputTokens": max]]))
            let parts = (((o["candidates"] as? [[String: Any]])?.first?["content"] as? [String: Any])?["parts"] as? [[String: Any]]) ?? []
            return parts.compactMap { $0["text"] as? String }.joined().trimmingCharacters(in: .whitespacesAndNewlines)
        case .ollama:
            let o = try await send(p.name, request(p, c, b + "/api/chat", body: ["model": model, "stream": false, "messages": [["role": "system", "content": system], ["role": "user", "content": user]]]))
            return ((o["message"] as? [String: Any])?["content"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        default:
            let o = try await send(p.name, request(p, c, b + "/chat/completions", body: ["model": model, "messages": [["role": "system", "content": system], ["role": "user", "content": user]]]))
            return (((o["choices"] as? [[String: Any]])?.first?["message"] as? [String: Any])?["content"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        }
    }

    /// Unit-length vectors, in input order.
    static func embed(_ p: AIProvider, _ c: ProviderConfig, _ texts: [String]) async throws -> [[Double]] {
        guard p.hasEmbeddings else { throw AIError(code: .setup, message: p.note ?? "\(p.name) has no embeddings.") }
        let model = c.embedModel?.isEmpty == false ? c.embedModel! : (p.embedDefault ?? "")
        guard !model.isEmpty else { throw AIError(code: .setup, message: "Pick an embedding model for \(p.name).") }
        let b = try base(p, c); var out: [[Double]]
        switch p.kind {
        case .gemini:
            let o = try await send(p.name, request(p, c, b + "/models/\(model):batchEmbedContents", body: ["requests": texts.map { ["model": "models/\(model)", "content": ["parts": [["text": $0]]]] }]))
            out = (o["embeddings"] as? [[String: Any]] ?? []).map { ($0["values"] as? [NSNumber] ?? []).map(\.doubleValue) }
        case .ollama:
            let o = try await send(p.name, request(p, c, b + "/api/embed", body: ["model": model, "input": texts]))
            out = (o["embeddings"] as? [[NSNumber]] ?? []).map { $0.map(\.doubleValue) }
        default:
            let o = try await send(p.name, request(p, c, b + "/embeddings", body: ["model": model, "input": texts]))
            out = (o["data"] as? [[String: Any]] ?? []).sorted { ($0["index"] as? Int ?? 0) < ($1["index"] as? Int ?? 0) }.map { ($0["embedding"] as? [NSNumber] ?? []).map(\.doubleValue) }
        }
        guard out.count == texts.count else { throw AIError(code: .http, message: "\(p.name) returned an unexpected answer.") }
        return out.map { v in let n = sqrt(v.reduce(0) { $0 + $1 * $1 }); return n > 0 ? v.map { $0 / n } : v }
    }

    /// DeepL or LibreTranslate. DeepL: Free keys end in ":fx" and use api-free.deepl.com.
    static func translate(_ t: Translator, _ c: TranslatorConfig, text: String, target: String) async throws -> String {
        switch t {
        case .deepl:
            let key = c.key?.trimmingCharacters(in: .whitespaces) ?? ""
            guard !key.isEmpty, let u = URL(string: (key.hasSuffix(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com") + "/v2/translate") else { throw AIError(code: .setup, message: "Add your DeepL key.") }
            var r = URLRequest(url: u); r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "content-type"); r.setValue("DeepL-Auth-Key \(key)", forHTTPHeaderField: "authorization")
            let tl = ["en": "EN-US", "pt": "PT-BR"][target] ?? target.uppercased()
            r.httpBody = try JSONSerialization.data(withJSONObject: ["text": [text], "target_lang": tl])
            let o = try await send("DeepL", r)
            return ((o["translations"] as? [[String: Any]])?.first?["text"] as? String) ?? ""
        case .libre:
            var b = c.url?.isEmpty == false ? c.url! : "https://libretranslate.com"; while b.hasSuffix("/") { b.removeLast() }
            guard let u = URL(string: b + "/translate") else { throw AIError(code: .setup, message: "That address isn’t valid.") }
            var r = URLRequest(url: u); r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "content-type")
            var body: [String: Any] = ["q": text, "source": "auto", "target": target, "format": "text"]; if let k = c.key, !k.isEmpty { body["api_key"] = k }
            r.httpBody = try JSONSerialization.data(withJSONObject: body)
            return try await send("LibreTranslate", r)["translatedText"] as? String ?? ""
        default: throw AIError(code: .setup, message: "Not a translation service.")
        }
    }

    /// A cheap check that the key works: lists models (no tokens), or one tiny request.
    static func test(_ p: AIProvider, _ c: ProviderConfig) async throws -> (note: String, models: ModelList) {
        if p == .voyage { _ = try await embed(p, c, ["test"]); return ("Key works", try await models(p, c)) }
        let m = try await models(p, c)
        return ("\(m.chat.count) \(m.chat.count == 1 ? "model" : "models")" + (m.embed.isEmpty ? "" : ", \(m.embed.count) for embeddings"), m)
    }
    static func test(_ t: Translator, _ c: TranslatorConfig) async throws -> String {
        if t == .libre { _ = try await translate(.libre, c, text: "hello", target: "es"); return "Server works" }
        let key = c.key?.trimmingCharacters(in: .whitespaces) ?? ""
        guard let u = URL(string: (key.hasSuffix(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com") + "/v2/usage") else { throw AIError(code: .setup, message: "Add your DeepL key.") }
        var r = URLRequest(url: u); r.setValue("DeepL-Auth-Key \(key)", forHTTPHeaderField: "authorization")
        let o = try await send("DeepL", r)
        let used = o["character_count"] as? Int ?? 0, limit = o["character_limit"] as? Int ?? 0
        return limit > 0 ? "\(used.formatted()) of \(limit.formatted()) characters used" : "Key works"
    }
}
