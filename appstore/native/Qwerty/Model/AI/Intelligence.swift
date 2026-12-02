import Foundation
import Observation
import CryptoKit

/// Settings → Intelligence: the translator, and the optional bring-your-own-key AI assistant. Prefs (not secret) are
/// account settings, same JSON as the PWA ("qwerty-ai-prefs"); keys live only in the end-to-end encrypted vault.
@Observable @MainActor
final class Intelligence {
    struct Prefs: Codable, Equatable {
        var on = false
        var chat = ""                      // AIProvider raw value
        var emb = "device"                 // "device" or an AIProvider raw value
        var tr: Translator = .qwerty
        var feat = Features()
        struct Features: Codable, Equatable { var summarize = true; var write = true; var search = true; var mod = true }
    }
    enum VaultState { case none, locked, open }

    var prefs: Prefs = Intelligence.loadPrefs() { didSet { if let d = try? JSONEncoder().encode(prefs) { UserDefaults.standard.set(d, forKey: "qwerty-ai-prefs") } } }
    private(set) var vault: VaultState = .none
    private(set) var contents = VaultContents()
    private(set) var blob: VaultBlob?
    private var key: SymmetricKey?
    var models: [AIProvider: ModelList] = [:]

    init() {
        blob = VaultSync.load()
        guard let blob else { return }
        vault = .locked
        if let k = KeyVault.loadDeviceKey(), let c = try? KeyVault.open(blob, key: k) { key = k; contents = c; vault = .open }
    }
    nonisolated private static func loadPrefs() -> Prefs { UserDefaults.standard.data(forKey: "qwerty-ai-prefs").flatMap { try? JSONDecoder().decode(Prefs.self, from: $0) } ?? Prefs() }

    // MARK: Vault
    /// A new recovery key to show the person; nothing is stored until they confirm they've saved it.
    func newRecoveryKey() -> String { KeyVault.newRecoveryKey() }
    /// Sets up the vault, or re-keys it with a new recovery key (new salt), keeping the keys inside.
    func confirm(recoveryKey: String) throws {
        let salt = KeyVault.newSalt(), k = try KeyVault.derive(recoveryKey, salt: salt)
        let b = try KeyVault.seal(contents, key: k, salt: salt)
        key = k; blob = b; VaultSync.save(b); KeyVault.saveDeviceKey(k); vault = .open
    }
    func unlock(recoveryKey: String) throws {
        guard let blob else { return }
        let k = try KeyVault.derive(recoveryKey, salt: blob.salt, rounds: blob.iter)
        contents = try KeyVault.open(blob, key: k); key = k; KeyVault.saveDeviceKey(k); vault = .open
    }
    func lock() { KeyVault.forgetDeviceKey(); key = nil; contents = VaultContents(); vault = blob == nil ? .none : .locked }
    func deleteAll() {
        KeyVault.forgetDeviceKey(); VaultSync.save(nil); blob = nil; key = nil; contents = VaultContents(); vault = .none
        prefs.chat = ""; prefs.emb = "device"; if prefs.tr != .qwerty { prefs.tr = .qwerty }
    }
    private func reseal() throws {
        guard let key, let blob else { return }
        let b = try KeyVault.seal(contents, key: key, salt: blob.salt); self.blob = b; VaultSync.save(b)
    }

    // MARK: Providers
    func config(_ p: AIProvider) -> ProviderConfig? { contents.prov[p.rawValue] }
    func translatorConfig(_ t: Translator) -> TranslatorConfig? { contents.tr[t.rawValue] }
    func ready(_ p: AIProvider, embeddings: Bool = false) -> Bool {
        guard let c = config(p) else { return false }
        if p.needsKey && (c.key ?? "").isEmpty { return false }
        if p.needsAccount && (c.account ?? "").isEmpty { return false }
        if embeddings { return p.hasEmbeddings && !((c.embedModel ?? p.embedDefault) ?? "").isEmpty }
        return !p.embedOnly && !(c.model ?? "").isEmpty
    }
    var chatProvider: AIProvider? { AIProvider(rawValue: prefs.chat).flatMap { ready($0) ? $0 : nil } }
    var embeddingProvider: AIProvider? { prefs.on ? AIProvider(rawValue: prefs.emb).flatMap { ready($0, embeddings: true) ? $0 : nil } : nil }
    func isOn(_ f: KeyPath<Prefs.Features, Bool>) -> Bool { prefs.on && prefs.feat[keyPath: f] && chatProvider != nil }
    func label(_ p: AIProvider, embeddings: Bool = false) -> String { p.name + " · " + ((embeddings ? config(p)?.embedModel ?? p.embedDefault : config(p)?.model) ?? "") }

    /// Tests the key (lists models; no tokens spent) and saves it unless the provider rejected it. A network failure
    /// still saves: the key is checked again on first use.
    func save(_ p: AIProvider, key newKey: String, account: String, url: String) async -> (ok: Bool, message: String) {
        var c = config(p) ?? ProviderConfig()
        if !newKey.trimmingCharacters(in: .whitespaces).isEmpty { c.key = newKey.trimmingCharacters(in: .whitespacesAndNewlines) }
        if !account.isEmpty { c.account = account.trimmingCharacters(in: .whitespaces) }
        if !url.isEmpty { c.url = url.trimmingCharacters(in: .whitespaces) }
        if p.needsKey && (c.key ?? "").isEmpty { return (false, "Paste your \(p.name) key first.") }
        if p.needsAccount && (c.account ?? "").isEmpty { return (false, "Add your Cloudflare account ID too.") }
        var result: (Bool, String)
        do {
            let r = try await AIClient.test(p, c); models[p] = r.models
            if c.model == nil, !p.embedOnly { c.model = AIClient.pickChat(r.models.chat) }
            if c.embedModel == nil, let d = p.embedDefault { c.embedModel = !d.isEmpty && (r.models.embed.contains(d) || r.models.embed.isEmpty) ? d : r.models.embed.first }
            result = (true, "Works. \(r.note).")
        } catch let e as AIError {
            if e.code == .key { return (false, e.message) }
            result = (false, e.message + (e.code == .connect ? " The key is saved; it’s checked again when you use it." : ""))
        } catch { return (false, error.localizedDescription) }
        contents.prov[p.rawValue] = c; try? reseal()
        if prefs.chat.isEmpty, ready(p) { prefs.chat = p.rawValue }
        return result
    }
    func setModel(_ p: AIProvider, chat: String? = nil, embed: String? = nil) {
        guard var c = config(p) else { return }
        if let chat { c.model = chat }; if let embed { c.embedModel = embed }
        contents.prov[p.rawValue] = c; try? reseal()
    }
    func remove(_ p: AIProvider) {
        contents.prov[p.rawValue] = nil; try? reseal()
        if prefs.chat == p.rawValue { prefs.chat = AIProvider.allCases.first { ready($0) }?.rawValue ?? "" }
        if prefs.emb == p.rawValue { prefs.emb = "device" }
    }
    func saveTranslator(_ t: Translator, key: String, url: String) async -> (ok: Bool, message: String) {
        var c = translatorConfig(t) ?? TranslatorConfig()
        if !key.isEmpty { c.key = key.trimmingCharacters(in: .whitespacesAndNewlines) }
        if !url.isEmpty { c.url = url.trimmingCharacters(in: .whitespaces) }
        if t == .deepl && (c.key ?? "").isEmpty { return (false, "Paste your DeepL key first.") }
        var result: (Bool, String)
        do { result = (true, "Works. " + (try await AIClient.test(t, c)) + ".") }
        catch let e as AIError { if e.code == .key { return (false, e.message) }; result = (false, e.message + " Saved anyway.") }
        catch { return (false, error.localizedDescription) }
        contents.tr[t.rawValue] = c; try? reseal()
        return result
    }

    // MARK: Features
    func ask(system: String, user: String, max: Int = 800) async throws -> String {
        guard let p = chatProvider, let c = config(p) else { throw AIError(code: .setup, message: "Add a key in Settings → Intelligence.") }
        return try await AIClient.chat(p, c, system: system, user: user, max: max)
    }
    func embed(_ texts: [String]) async throws -> [[Double]] {
        guard let p = embeddingProvider, let c = config(p) else { throw AIError(code: .setup, message: "Pick an embedding provider in Settings → Intelligence.") }
        return try await AIClient.embed(p, c, texts)
    }
    /// The translator chosen in Intelligence. The AI assistant translates only when it's chosen there.
    func translate(_ text: String, to lang: (code: String, name: String)) async throws -> (text: String, by: String) {
        switch prefs.tr {
        case .deepl, .libre: return (try await AIClient.translate(prefs.tr, translatorConfig(prefs.tr) ?? TranslatorConfig(), text: text, target: lang.code), prefs.tr.name)
        case .ai:
            let t = try await ask(system: "Translate this social media post into \(lang.name). Keep hashtags, @mentions, emoji and line breaks exactly as they are. Reply with the translation only.", user: text, max: 1200)
            return (t, chatProvider?.name ?? "")
        case .qwerty:
            throw AIError(code: .setup, message: "The built-in translator isn’t connected in this build. Pick DeepL, LibreTranslate or your AI in Settings → Intelligence.")
        }
    }
    func summarize(_ text: String, conversation: Bool) async throws -> String {
        try await ask(system: "You summarize posts from a social network for the person reading them. Be neutral and faithful; don’t add facts. Reply with 2 to 4 short bullet points starting with \"• \", in the language of the text." + (conversation ? " Cover the main points and where people agree or disagree." : ""), user: String(text.prefix(12000)), max: 400)
    }
    enum Rewrite: String, CaseIterable, Identifiable {
        case proofread = "Fix spelling and grammar", shorter = "Make it shorter", friendlier = "Make it friendlier", formal = "Make it more formal"
        var id: String { rawValue }
        var how: String {
            switch self {
            case .proofread: "Fix spelling, grammar and punctuation only; change nothing else."
            case .shorter: "Make it shorter and clearer without losing the point."
            case .friendlier: "Make the tone warmer and friendlier."
            case .formal: "Make the tone more formal and professional."
            }
        }
    }
    func rewrite(_ draft: String, _ how: Rewrite) async throws -> String {
        try await ask(system: "You edit social media drafts. \(how.how) Keep the author’s voice, language, @mentions, #hashtags, links and emoji. Reply with the edited draft only.", user: draft, max: 1200)
    }
    /// Words for a filter (moderation and curation help). Returns lowercase words not already in `have`.
    func suggestWords(topic: String, have: [String]) async throws -> [String] {
        let have = have.map { $0.lowercased() }
        let out = try await ask(system: "You help people filter their social media feed. Reply with a JSON array of up to 8 lowercase words, short phrases or #hashtags that posts about the topic often use, in the topic’s language. Leave out these: \(have). No other text.", user: "Topic: \(topic)", max: 300)
        let json = out.range(of: "\\[[\\s\\S]*\\]", options: .regularExpression).map { String(out[$0]) } ?? out
        let words = (try? JSONDecoder().decode([String].self, from: Data(json.utf8))) ?? json.split(whereSeparator: { $0 == "\n" || $0 == "," }).map { $0.trimmingCharacters(in: CharacterSet(charactersIn: " -*\"")) }
        return Array(words.map { $0.lowercased().trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty && $0.count < 40 && !have.contains($0) }.prefix(8))
    }
}
