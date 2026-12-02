import Foundation
import NaturalLanguage
import Observation

/// Where a filter applies. Same contexts as Mastodon's /api/v2/filters (home, notifications, public, thread, account).
enum FilterContext: String, CaseIterable, Codable, Identifiable {
    case home, notifications, publicFeeds = "public", thread, account
    var id: String { rawValue }
    var label: String {
        switch self {
        case .home: "Home and lists"
        case .notifications: "Notifications"
        case .publicFeeds: "Public feeds and hashtags"
        case .thread: "Conversations"
        case .account: "Profiles"
        }
    }
}

/// A keyword or topic filter. Keyword filters have Mastodon's shape (title, context, filter_action warn | hide | blur,
/// expires_at, keywords with whole_word) so they sync with the person's server; tagsOnly / exceptFollowing are Qwerty extras.
/// Topic filters are Qwerty-only and are matched on the device (TopicIndex), never sent anywhere.
struct ContentFilter: Identifiable, Codable, Hashable {
    enum Action: String, Codable, CaseIterable, Identifiable { case warn, hide, blur; var id: String { rawValue } }
    enum Strength: String, Codable, CaseIterable, Identifiable { case broad, strict; var id: String { rawValue } }
    struct Keyword: Codable, Hashable, Identifiable { var id = UUID(); var keyword: String; var wholeWord = true }

    var id: String = UUID().uuidString
    var title: String
    var context: Set<FilterContext> = Set(FilterContext.allCases)
    var action: Action = .warn
    var expiresAt: Date?
    var keywords: [Keyword] = []
    var tagsOnly = false
    var exceptFollowing = false
    var paused = false
    // Topic filters
    var topic: String?
    var related: [String] = []
    var strength: Strength = .broad
    var notAbout: Set<String> = []
    // Round 2
    var statuses: [String] = []              // posts added with "Filter this post" (Mastodon filter statuses)
    var startsAt: Date?                      // starts later (qwerty. only; sent to the server when it starts)
    var duration: FilterDuration?            // what Renew uses
    var pack: String?                        // a subscribed filter pack: its words come from the pack
    var aiWords: [String] = []               // words the AI suggested ("Also matches")
    var off: Set<String> = []                // pack or suggested words left out

    var isTopic: Bool { topic != nil }
    var isLater: Bool { startsAt.map { $0 > .now } ?? false }
    var isExpired: Bool { expiresAt.map { $0 <= .now } ?? false }
    var isActive: Bool { !paused && !isLater && !isExpired }
    /// Sets the duration; the end follows the start (a 6-hour filter starting Thursday 9 pm ends Friday 3 am).
    mutating func setDuration(_ d: FilterDuration) { duration = d; expiresAt = d.seconds.map { (isLater ? startsAt! : .now).addingTimeInterval($0) } }
    mutating func renew() { startsAt = nil; setDuration(duration.flatMap { $0 == .forever ? nil : $0 } ?? .day) }
    /// What a post is matched against: the filter's keywords, its pack's words and kept suggestions.
    var matchWords: [(word: String, whole: Bool)] {
        if let pack, let p = FilterPack.all.first(where: { $0.id == pack }) { return p.words.filter { !off.contains($0) }.map { (word: $0, whole: true) } }
        return keywords.map { (word: $0.keyword, whole: $0.wholeWord) } + aiWords.filter { !off.contains($0) }.map { (word: $0, whole: true) }
    }
    init(subscribing p: FilterPack) { self.init(id: "pk" + p.id, title: p.title, context: [.home, .notifications, .publicFeeds, .thread], action: p.action); pack = p.id }
    init(id: String = UUID().uuidString, title: String, context: Set<FilterContext> = Set(FilterContext.allCases), action: Action = .warn, expiresAt: Date? = nil, keywords: [Keyword] = [], topic: String? = nil, related: [String] = []) {
        self.id = id; self.title = title; self.context = context; self.action = action; self.expiresAt = expiresAt; self.keywords = keywords; self.topic = topic; self.related = related
    }

    /// Same demo filters as the PWA and the mock.
    static let seed: [ContentFilter] = [
        ContentFilter(id: "f1", title: "Spoilers", context: [.publicFeeds, .thread], keywords: [Keyword(keyword: "spoiler")]),
        ContentFilter(id: "f2", title: "Local election", keywords: [Keyword(keyword: "election")]),
        ContentFilter(id: "t1", title: "Local politics", topic: "local politics", related: ["city council", "elections", "ballots", "levy"])
    ]

    var summary: String {
        let act = ["warn": "Warn", "hide": "Hide", "blur": "Blur media"][action.rawValue] ?? "Warn"
        let nk = matchWords.count, np = statuses.count
        let what = isTopic ? "Topic · \(strength == .strict ? "Strict" : "Broad")" : [nk > 0 || np == 0 ? "\(nk) \(nk == 1 ? "keyword" : "keywords")" : "", np > 0 ? "\(np) \(np == 1 ? "post" : "posts")" : ""].filter { !$0.isEmpty }.joined(separator: ", ")
        let when = isLater ? "Starts \(startsAt!.formatted(date: .abbreviated, time: .shortened))" : isExpired ? "Expired" : ""
        let ctx = context.count == FilterContext.allCases.count ? "Everywhere" : FilterContext.allCases.filter { context.contains($0) }.map { $0.label.components(separatedBy: " ")[0] }.joined(separator: ", ")
        return [act, what, ctx, when, paused ? "Paused" : ""].filter { !$0.isEmpty }.joined(separator: " · ")
    }

    /// The Filter entity other Mastodon apps on the account read (/api/v2/filters). Kept suggestions and pack words become
    /// ordinary keywords; qwerty.-only options travel under `qwerty`. Topic, paused and not-yet-started filters aren't sent.
    struct MastodonFilter: Codable, Hashable {
        struct Keyword: Codable, Hashable { var id: String; var keyword: String; var whole_word: Bool }
        struct Status: Codable, Hashable { var id: String; var status_id: String }
        struct Extras: Codable, Hashable { var tags_only: Bool; var except_following: Bool; var pack: String? }
        var id: String; var title: String; var context: [String]; var expires_at: String?; var filter_action: String
        var keywords: [Keyword]; var statuses: [Status]; var qwerty: Extras
    }
    var mastodonEntity: MastodonFilter? {
        guard !isTopic, !paused, !isLater else { return nil }
        var seen = Set<String>(), kws: [MastodonFilter.Keyword] = []
        for (i, k) in matchWords.enumerated() {
            let w = k.word.hasPrefix("#") ? String(k.word.dropFirst()) : k.word, n = FilterMatcher.normalize(w)
            if n.isEmpty || seen.contains(n) { continue }; seen.insert(n)
            kws.append(.init(id: "\(id)k\(i)", keyword: w, whole_word: k.whole))
        }
        return MastodonFilter(id: id, title: title, context: FilterContext.allCases.filter { context.contains($0) }.map(\.rawValue), expires_at: expiresAt.map { ISO8601DateFormatter().string(from: $0) },
                              filter_action: action.rawValue, keywords: kws, statuses: statuses.enumerated().map { .init(id: "\(id)s\($0.offset)", status_id: $0.element) },
                              qwerty: .init(tags_only: tagsOnly, except_following: exceptFollowing, pack: pack))
    }
}

/// Durations: Mastodon's web form (30 min to 1 week) plus Bluesky's 30 days.
enum FilterDuration: String, Codable, CaseIterable, Identifiable {
    case forever, halfHour, hour, sixHours, twelveHours, day, week, month
    var id: String { rawValue }
    var seconds: TimeInterval? {
        switch self {
        case .forever: nil
        case .halfHour: 1800
        case .hour: 3600
        case .sixHours: 21600
        case .twelveHours: 43200
        case .day: 86400
        case .week: 604800
        case .month: 2_592_000
        }
    }
    var label: String {
        switch self {
        case .forever: "Forever"
        case .halfHour: "30 minutes"
        case .hour: "1 hour"
        case .sixHours: "6 hours"
        case .twelveHours: "12 hours"
        case .day: "24 hours"
        case .week: "7 days"
        case .month: "30 days"
        }
    }
}

/// Filter packs: word lists writers and communities keep up to date. Subscribers get the pack's words as they change;
/// words they leave out stay out; action, places, duration and people-you-follow stay theirs.
struct FilterPack: Identifiable, Hashable {
    let id: String; let by: String; let title: String; let detail: String; let words: [String]; let action: ContentFilter.Action; let updated: String
    static let all: [FilterPack] = [
        FilterPack(id: "p1", by: "luca", title: "Festival spoilers", detail: "Endings and twists from this season’s festival films.", words: ["ending explained", "final scene", "post-credits", "plot twist", "#festivalspoilers"], action: .warn, updated: "2 days ago"),
        FilterPack(id: "p2", by: "jonah", title: "Match-day scores", detail: "Scores and results, for when you’re watching later.", words: ["final score", "full time", "match result", "scoreline", "#scores"], action: .hide, updated: "today"),
        FilterPack(id: "p3", by: "mara", title: "A break from breaking news", detail: "A gentle set for days you need a pause.", words: ["breaking news", "death toll", "casualties", "live updates"], action: .warn, updated: "last week")
    ]
}

struct FilterHit {
    enum Why { case keyword(String), topic(strong: Bool), post }
    let filter: ContentFilter
    let action: ContentFilter.Action
    let why: Why
    var label: String {
        switch why {
        case .keyword(let k): "Matched “\(k)”"
        case .topic(let strong): "About \(filter.topic ?? filter.title)" + (strong ? "" : " · possible match")
        case .post: "You added this post to the filter."
        }
    }
}

/// Keyword matching, the same rules as the PWA (AniF7v4 fNorm / fTokens / kwMatch): compatibility forms fold (fullwidth,
/// mathematical bold), accents drop on Latin, Greek and Cyrillic letters, case folds, zero-width characters go, look-alike
/// letters map to Latin, number swaps are undone (sp0ilers), plurals and #tags match ("local news" matches #localnews),
/// mentions and links are skipped, and languages written without spaces match by substring.
enum FilterMatcher {
    static let confusables: [Character: Character] = ["а": "a", "в": "b", "е": "e", "к": "k", "м": "m", "н": "h", "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x", "і": "i", "ј": "j", "ѕ": "s", "ԁ": "d", "ԛ": "q", "ԝ": "w", "ο": "o", "ν": "v", "ι": "i", "κ": "k", "ρ": "p", "τ": "t", "υ": "u", "χ": "x", "ɑ": "a", "ɡ": "g", "ı": "i"]
    static let leet: [Character: Character] = ["0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "|": "l"]

    struct Tokens { var raw: String; var tags: [String]; var stems: [String]; var alt: [String]; var flat: String; var aflat: String }

    static func normalize(_ s: String) -> String {
        var out = String.UnicodeScalarView(); var prev: UInt32 = 0
        for u in s.decomposedStringWithCompatibilityMapping.unicodeScalars {
            let mark = u.properties.generalCategory == .nonspacingMark
            // Drop accents only after Latin, IPA, Greek and Cyrillic letters (U+0000–052F, U+1E00–1EFF); keep Japanese ゛ etc.
            if mark && (prev < 0x0530 || (0x1E00...0x1EFF).contains(prev)) { continue }
            if [0x200B, 0x200C, 0x200D, 0x200E, 0x200F, 0x2060, 0xFEFF, 0x00AD].contains(u.value) { continue }
            out.append(u); if !mark { prev = u.value }
        }
        return String(String(out).precomposedStringWithCanonicalMapping.lowercased().map { confusables[$0] ?? $0 })
    }
    static func stem(_ w: String) -> String {
        guard w.count > 3 else { return w }
        if w.count > 4 && w.hasSuffix("ies") { return String(w.dropLast(3)) + "y" }
        if w.hasSuffix("ss") || w.hasSuffix("us") || w.hasSuffix("is") { return w }
        for e in ["shes", "ches", "xes", "zes", "sses"] where w.hasSuffix(e) { return String(w.dropLast(2)) }
        return w.hasSuffix("s") ? String(w.dropLast()) : w
    }
    static func words(_ s: Substring) -> [String] { s.split { !($0.isLetter || $0.isNumber) }.map(String.init) }
    static func noSpaceScript(_ s: String) -> Bool {
        s.unicodeScalars.contains { u in
            let v = u.value
            return (0x4E00...0x9FFF).contains(v) || (0x3400...0x4DBF).contains(v) || (0x3040...0x30FF).contains(v) || (0xAC00...0xD7AF).contains(v)
                || (0x1100...0x11FF).contains(v) || (0x0E00...0x0EFF).contains(v) || (0x1780...0x17FF).contains(v) || (0x1000...0x109F).contains(v)
        }
    }
    static func tokens(_ src: String) -> Tokens {
        let raw = normalize(src); var tags: [String] = [], ws: [String] = [], alt: [String] = []
        for chunk in raw.split(whereSeparator: \.isWhitespace) {
            if chunk.hasPrefix("@") || chunk.contains("://") || chunk.hasPrefix("www.") { continue }
            if let h = chunk.firstIndex(of: "#"), chunk[chunk.startIndex..<h].allSatisfy({ !($0.isLetter || $0.isNumber) }) {
                let t = chunk[chunk.index(after: h)...].prefix { $0.isLetter || $0.isNumber || $0 == "_" }.replacingOccurrences(of: "_", with: "")
                if !t.isEmpty { tags.append(t) }
            }
            let w = words(chunk); ws += w
            let core = chunk.drop { !($0.isLetter || $0.isNumber || $0 == "$" || $0 == "@") }
            let trimmed = String(core.reversed().drop { !($0.isLetter || $0.isNumber) }.reversed())
            if trimmed.contains(where: { $0.isASCII && $0.isLetter }), trimmed.contains(where: { leet[$0] != nil }) {
                let m = words(Substring(String(trimmed.map { leet[$0] ?? $0 })))
                if m != w { alt += m }
            }
        }
        return Tokens(raw: raw, tags: tags, stems: ws.map(stem), alt: alt.map(stem), flat: " " + ws.joined(separator: " ") + " ", aflat: " " + alt.joined(separator: " ") + " ")
    }
    static func matches(_ keyword: String, wholeWord: Bool, in tk: Tokens, tagsOnly: Bool) -> Bool {
        var kw = normalize(keyword).trimmingCharacters(in: .whitespaces), tagsOnly = tagsOnly
        guard !kw.isEmpty else { return false }
        if kw.hasPrefix("#") { tagsOnly = true; kw.removeFirst() }
        let ws = words(Substring(kw))
        if ws.isEmpty { return !tagsOnly && tk.raw.contains(kw) }                       // emoji and symbols
        let joined = ws.joined()
        if noSpaceScript(kw) { return tk.tags.contains { $0.contains(joined) } || (!tagsOnly && tk.raw.contains(kw)) }
        if tk.tags.contains(where: { wholeWord ? stem($0) == stem(joined) : $0.contains(joined) }) { return true }
        if tagsOnly { return false }
        if !wholeWord && joined.count > 1 { let p = ws.joined(separator: " "); return tk.flat.contains(p) || tk.aflat.contains(p) }
        let sw = ws.map(stem)
        func seq(_ l: [String]) -> Bool {
            guard l.count >= sw.count else { return false }
            for i in 0...(l.count - sw.count) where Array(l[i..<(i + sw.count)]) == sw { return true }
            return false
        }
        return seq(tk.stems) || seq(tk.alt)
    }
    /// Content warning, text and link card title.
    static func source(_ n: Note) -> String { [n.cw ?? "", n.text, n.link?.title ?? ""].joined(separator: " \n ") }
}

/// Topic filters on the device: Apple's NaturalLanguage sentence embedding (English, ships with the OS, no download).
/// Same scoring as the PWA: a topic is its name in four phrasings plus its related words; a post's score is its best
/// cosine similarity; it counts when it stands out from the rest of the feed (Strict: 2.0 standard deviations and ≥ 0.33,
/// Broad: 1.4 and ≥ 0.28). The thresholds were tuned on the PWA's model (all-MiniLM-L6-v2); re-tune them in Xcode for
/// Apple's embedding before shipping. Topic filters default to Warn.
@Observable @MainActor
final class TopicIndex {
    enum State { case off, loading, ready, unavailable }
    var state: State = .off
    private var vectors: [String: [Double]] = [:]
    private(set) var scores: [String: [String: (s: Double, z: Double)]] = [:]
    /// Set from Settings → Intelligence → Embeddings. nil = Apple's on-device model.
    var remote: (@Sendable ([String]) async throws -> [[Double]])?
    var remoteName: String?

    func start(notes: [Note], filters: [ContentFilter]) {
        guard state == .off || state == .unavailable else { return }
        state = .loading
        if let remote { startRemote(notes: notes, filters: filters, remote); return }
        let texts = notes.map { ($0.id, [$0.cw ?? "", $0.text].filter { !$0.isEmpty }.joined(separator: ". ")) }
        Task.detached(priority: .utility) {
            guard let emb = NLEmbedding.sentenceEmbedding(for: .english) else { await MainActor.run { self.state = .unavailable }; return }
            var v: [String: [Double]] = [:]
            for (id, t) in texts { if let x = emb.vector(for: t) { v[id] = Self.unit(x) } }
            await MainActor.run { self.vectors = v; self.rescore(filters); self.state = .ready }
        }
    }
    func stop() { state = .off; scores = [:]; vectors = [:] }
    private func startRemote(notes: [Note], filters: [ContentFilter], _ embed: @escaping @Sendable ([String]) async throws -> [[Double]]) {
        let items = notes.map { ($0.id, [$0.cw ?? "", $0.text].filter { !$0.isEmpty }.joined(separator: ". ")) }
        Task {
            do {
                var v: [String: [Double]] = [:]
                for start in stride(from: 0, to: items.count, by: 32) {
                    let part = Array(items[start..<min(start + 32, items.count)]), out = try await embed(part.map(\.1))
                    for (i, x) in out.enumerated() { v[part[i].0] = x }
                }
                guard state == .loading else { return }
                vectors = v; try await rescoreRemote(filters, embed); state = .ready
            } catch { state = .unavailable }
        }
    }
    private func rescoreRemote(_ filters: [ContentFilter], _ embed: @Sendable ([String]) async throws -> [[Double]]) async throws {
        for f in filters where f.isTopic {
            let t = (f.topic ?? f.title).trimmingCharacters(in: .whitespaces)
            let desc = try await embed([t, "A post about \(t)", "News about \(t)", "Opinions on \(t)"] + f.related)
            score(f, desc)
        }
    }
    private func score(_ f: ContentFilter, _ desc: [[Double]]) {
        var s: [String: Double] = [:]
        for (id, v) in vectors { s[id] = desc.map { Self.dot(v, $0) }.max() ?? 0 }
        let vals = Array(s.values), mean = vals.reduce(0, +) / Double(max(vals.count, 1))
        let sd = max(sqrt(vals.reduce(0) { $0 + ($1 - mean) * ($1 - mean) } / Double(max(vals.count, 1))), 1e-6)
        scores[f.id] = s.mapValues { (s: $0, z: ($0 - mean) / sd) }
    }
    func rescore(_ filters: [ContentFilter]) {
        if let remote { Task { try? await rescoreRemote(filters, remote) }; return }
        guard let emb = NLEmbedding.sentenceEmbedding(for: .english) else { return }
        for f in filters where f.isTopic {
            let t = (f.topic ?? f.title).trimmingCharacters(in: .whitespaces)
            let desc = ([t, "A post about \(t)", "News about \(t)", "Opinions on \(t)"] + f.related).compactMap { emb.vector(for: $0).map(Self.unit) }
            var s: [String: Double] = [:]
            for (id, v) in vectors { s[id] = desc.map { Self.dot(v, $0) }.max() ?? 0 }
            let vals = Array(s.values), mean = vals.reduce(0, +) / Double(max(vals.count, 1))
            let sd = max(sqrt(vals.reduce(0) { $0 + ($1 - mean) * ($1 - mean) } / Double(max(vals.count, 1))), 1e-6)
            scores[f.id] = s.mapValues { (s: $0, z: ($0 - mean) / sd) }
        }
    }
    func hit(_ f: ContentFilter, _ noteID: String) -> FilterHit.Why? {
        guard state == .ready, !f.notAbout.contains(noteID), let r = scores[f.id]?[noteID] else { return nil }
        let strict = f.strength == .strict
        // The similarity floor is tuned for the on-device model; a provider's model is judged by how much a post stands out.
        guard r.z >= (strict ? 2.0 : 1.4), remote != nil || r.s >= (strict ? 0.33 : 0.28) else { return nil }
        return .topic(strong: r.z >= 2.0)
    }
    nonisolated static func unit(_ v: [Double]) -> [Double] { let n = sqrt(v.reduce(0) { $0 + $1 * $1 }); return n > 0 ? v.map { $0 / n } : v }
    nonisolated static func dot(_ a: [Double], _ b: [Double]) -> Double { zip(a, b).reduce(0) { $0 + $1.0 * $1.1 } }
}
