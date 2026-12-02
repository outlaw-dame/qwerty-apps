import Foundation

/// How replies are laid out. Kept as a setting so all three can be compared on device
/// (Settings → Appearance → Threads, or launch argument "-qwerty-thread cards").
enum ThreadStyle: String, CaseIterable, Identifiable, Codable {
    case outline, cards, footnote
    var id: String { rawValue }
    var label: String { switch self { case .outline: "Outline"; case .cards: "Cards"; case .footnote: "Footnote" } }
    var detail: String {
        switch self {
        case .outline: "Whole tree on one page, indented, long branches fold."
        case .cards: "Each conversation in its own card."
        case .footnote: "Serif replies, one level shown, drill into busy branches."
        }
    }
}

enum ReplySort: String, CaseIterable, Identifiable {
    case oldest = "Oldest first", popular = "Popular"
    var id: String { rawValue }
}

struct Reply: Identifiable, Hashable {
    let id: String
    var author: String
    var text: String
    var ago: String
    var likes = 0
    var mention: String?
    /// Private mention / direct reply: who else can see it.
    var privateTo: String?
    var reposts = 0
    var quotes = 0
    var children: [Reply] = []

    var total: Int { children.reduce(0) { $0 + 1 + $1.total } }
    var faces: [String] {
        var seen: [String] = []
        for c in children where !seen.contains(c.author) { seen.append(c.author) }
        return Array(seen.prefix(3))
    }
    func contains(author a: String) -> Bool { author == a || children.contains { $0.contains(author: a) } }
    func path(to id: String) -> [Reply]? {
        if self.id == id { return [self] }
        for c in children { if let p = c.path(to: id) { return [self] + p } }
        return nil
    }
}

/// Phanpy-style thread: the post plus the author's own follow-ups (one connected chain),
/// public replies as a tree, and private mentions shown separately.
struct NoteThread {
    var author: String
    var chain: [Note]
    var replies: [Reply]
    var privates: [Reply]
    var count: Int { replies.reduce(0) { $0 + 1 + $1.total } + privates.count }
}

extension Sample {
    static let selfChain: [String: [Note]] = [
        "n1": [Note(id: "n1b", author: "mara", text: "It’s the Halden Street branch. They let you stay past closing if you’re quiet.", at: .now.addingTimeInterval(-1740), counts: (3, 1, 40))]
    ]

    static let replies: [String: [Reply]] = [
        "n1": [
            Reply(id: "t1", author: "theo", text: "The closing-time sentences are the best ones.", ago: "20m", likes: 9, children: [
                Reply(id: "t2", author: "mara", text: "They’re the only ones I don’t revise.", ago: "18m", likes: 6, children: [
                    Reply(id: "t3", author: "theo", text: "Frame that.", ago: "15m", likes: 3)]),
                Reply(id: "t4", author: "noor", text: "Same with translation: the last hour is the honest one.", ago: "16m", likes: 11)]),
            Reply(id: "s1", author: "sam", text: "Which library? Asking for a pilgrimage.", ago: "12m", likes: 4, children: [
                Reply(id: "s2", author: "mara", text: "Halden Street, second floor. Window desk, left of the poetry.", ago: "10m", likes: 14, children: [
                    Reply(id: "s3", author: "sam", text: "On my list.", ago: "9m", likes: 1),
                    Reply(id: "s4", author: "inez", text: "The librarian’s cat is called Proust.", ago: "8m", likes: 22),
                    Reply(id: "s5", author: "theo", text: "The cat has opinions.", ago: "6m", likes: 7),
                    Reply(id: "s6", author: "jonah", text: "Can confirm.", ago: "4m", likes: 5)])]),
            Reply(id: "d1", author: "dami", text: "Libraries closing early is a housing story too.", ago: "5m", likes: 18, reposts: 6, quotes: 2),
        ]
    ]

    static let privateReplies: [String: [Reply]] = [
        "n1": [Reply(id: "p1", author: "noor", text: "Sending you the passage privately. It’s not mine to post yet.", ago: "3m", mention: "@mara", privateTo: "Noor")]
    ]

    static let responses: [String: [Reply]] = [
        "a1": [
            Reply(id: "k1", author: "kit", text: "The “one chapter a day” rule is exactly it. I tried it on a night bus and finished a book I’d abandoned twice.", ago: "38m", likes: 21, mention: "@mara", reposts: 3, quotes: 1, children: [
                Reply(id: "k2", author: "mara", text: "That’s the whole essay in one sentence. Mind if I quote it next week?", ago: "31m", likes: 9, mention: "@kit")]),
            Reply(id: "th", author: "theo", text: "Pencil and notebook is the bit people skip. Writing it down is what makes it stay.", ago: "1h", likes: 12, children: [
                Reply(id: "th1", author: "inez", text: "Margins count as a notebook.", ago: "50m", likes: 3),
                Reply(id: "th2", author: "sam", text: "I’ve started dating my underlines.", ago: "44m", likes: 5),
                Reply(id: "th3", author: "jonah", text: "Night Shift did an episode on hospital reading rooms. Same idea.", ago: "40m", likes: 8)]),
        ]
    ]
    static let privateResponses: [String: [Reply]] = [
        "a1": [Reply(id: "dm2", author: "noor", text: "Not for the thread: there’s an Arabic essay on this exact idea. Sending it over.", ago: "3m", mention: "@mara", privateTo: "Noor")]
    ]

    static func thread(_ id: String) -> NoteThread {
        guard let n = note(id) else { return NoteThread(author: "", chain: [], replies: [], privates: []) }
        return NoteThread(author: n.author, chain: [n] + (selfChain[id] ?? []), replies: replies[id] ?? [], privates: privateReplies[id] ?? [])
    }
}
