import Foundation

struct Writer: Identifiable, Hashable {
    enum Kind: Hashable { case person, writer, creator, journalist, org, bot }
    let id: String
    var name: String
    var handle: String
    var bio: String
    var avatar: URL?
    var kind: Kind = .person
    var verified = false
    var locked = false
    var bot: Bool { kind == .bot }
    var creator: Bool { kind == .creator || kind == .writer }
    var publication: String?
    /// Set for transparent avatars (Memoji, stickers).
    var avatarTint: String?
    // PWA W fields.
    var price: String?
    var subscribers: String?
    var since: String?
    var role: String?
    var org: String?
    var me = false
    /// Automated accounts: operator key, where the label was set, and an off-platform operator.
    var botBy: String?, botVia: String?, botOpName: String?, botContact: String?
    /// Flipboard magazines (ActivityPub Groups). `curator` is a writer id, `curatorHandle` the curator's handle when they have no profile here.
    var magazine = false
    var curator: String?, curatorHandle: String?
    /// Initials drawn in place of a photo (the PWA's dicebear initials avatars), so nothing is downloaded.
    var initialsStyle: InitialsStyle?
    /// Remote server shown beside the name (local qwerty.social accounts show none).
    var server: String? {
        let parts = handle.split(separator: "@")
        guard parts.count == 2, parts[1] != "qwerty.social" else { return nil }
        return String(parts[1])
    }
    /// On a qwerty server (qwerty.social, or ani.social in the PWA's sample data). Decides the link card style,
    /// as the PWA's `isMasto` does: anyone else gets the Mastodon-style card.
    var isLocal: Bool {
        let host = handle.split(separator: "@").last.map(String.init) ?? ""
        return handle.split(separator: "@").count < 2 || ["qwerty.social", "ani.social"].contains(host)
    }
    var initials: String { name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined() }
}

struct InitialsStyle: Hashable {
    var text: String
    var bg: String
    var fg: String
}

struct Note: Identifiable, Hashable {
    enum Audience: Hashable { case everyone, followers, paid }
    let id: String
    var author: String
    var text: String
    var at: Date
    var media: [Media] = []
    var cw: String?
    var sensitive = false
    var audience: Audience = .everyone
    var edits = 0
    var counts = (replies: 0, reposts: 0, likes: 0)
    var replyPolicy: ReplyPolicy = .anyone
    var sensReason: String?
    enum ReplyPolicy: Hashable { case anyone, following, mentioned }
    var quoteOf: String?
    var repostOf: String?
    /// Emoji-only note: shown large.
    var emoji = false
    /// Attached long-form article id.
    var article: String?
    /// New-episode note; the card links to the author's show.
    var cast = false
    var link: LinkCard?
    static func == (a: Note, b: Note) -> Bool { a.id == b.id }
    func hash(into h: inout Hasher) { h.combine(id) }
}

struct LinkCard: Hashable {
    var domain: String
    var title: String
    var desc: String
    var image: URL?
    var big = false
    /// Account that wrote the linked page (shown as "By …" with a discussion count).
    var creator: String?
    var discuss: Int?
}

struct Media: Hashable {
    var url: URL
    var alt: String?
    var isVideo = false
    var aspect: CGFloat = 4 / 3
    var gif = false
    var poster: URL?
    var duration: String?
}

/// The author's subscribers get a thin ring on their avatar in replies and responses.
enum SubTier: Hashable {
    case paid, free
    var hex: String { self == .paid ? "#4F9A68" : "#8F96F5" }
    var label: String { self == .paid ? "Paid subscriber" : "Free subscriber" }
}

struct Article: Identifiable, Hashable {
    let id: String
    var author: String
    var coAuthor: String?
    var title: String
    var dek: String
    var hero: URL?
    var body: [String]
    var access: Access = .free
    var minutes = 6
    var date = "Today"
    /// "Start here" guides pinned to a creator's Overview; hidden from Posts.
    var guide = false
    var published: Date?
    /// "1 Nov 2026 at 09:14 · 11 min read": exact time, not a weekday.
    var bylineMeta: String {
        let d = published?.formatted(date: .abbreviated, time: .shortened) ?? date
        return "\(d) · \(minutes) min read"
    }
    enum Access: Hashable { case free, paid, kept }
}

struct Show: Identifiable, Hashable {
    let id: String
    var title: String
    var host: String
    var art: URL?
    var tone: String
}

struct Episode: Identifiable, Hashable {
    let id: String
    var show: String
    var title: String
    var summary: String
    var minutes: Int
    var audio: URL?
    var video: URL?
    var chapters: [(title: String, start: Int)] = []
    var transcript: [(t: Int, text: String)] = []
    var date: String?
    /// Index of the transcript line the highlight card shows.
    var highlight: Int?
    var poster: URL?
    static func == (a: Episode, b: Episode) -> Bool { a.id == b.id }
    func hash(into h: inout Hasher) { h.combine(id) }
}
