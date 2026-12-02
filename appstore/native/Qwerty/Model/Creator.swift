import SwiftUI

/// Creator, professional and organisation profile data. Mirrors `CX` in AniF7v4 (the PWA),
/// so the native Overview / Chats / Collections / Shop / About tabs show the same content.
struct CreatorInfo {
    var price: Int?            // monthly, dollars; nil = free creator
    var subscribers: String
    var role: String?          // professional accounts: "Local politics editor"
    var org: String?           // professional accounts: org writer id
    var orgType: String?       // organisation accounts: "Member-funded newsroom"
    var free: String?
    var perks: [String] = []
    var patron: [String] = []
    var start: [String] = []   // guide article ids
    var lead: String?          // Top story article id
    var podcast: String?       // show id for podcast-only overviews
    var media: [MediaPost] = []
    var chats: [ChatRoom] = []
    var collections: [StoryCollection] = []
    var shop: [Product] = []
    var staff: [(id: String, role: String)] = []
    var server: String?
    var site: String?
    var founded: String?
    var standards: String?

    var isOrg: Bool { orgType != nil }
    var isPro: Bool { role != nil }
}

struct MediaPost: Hashable {
    enum Kind: String { case video = "Video", audio = "Audio", photos = "Photos", art = "Art" }
    var kind: Kind, symbol: String, source: String, meta: String, title: String, image: URL?, playable = false, paid = false
}

struct ChatRoom: Identifiable, Hashable {
    var id: String { name }
    var name: String, detail: String, members: String, symbol: String, tint: Tint
    var paid = false, unread = 0, readOnly = false, tag: String?
    enum Tint { case sage, spine, orange, link }
}

struct StoryCollection: Identifiable, Hashable {
    var id: String { title }
    var title: String, detail: String, articleIDs: [String], image: URL?
}

/// Mastodon featured tag (GET /api/v1/accounts/:id/featured_tags): name, statuses_count, last_status_at.
struct FeaturedTag: Identifiable, Hashable {
    var id: String { name }
    var name: String, posts: Int, lastUsed: String
}

/// Mastodon Collection (REST v1). Featured accounts consent: pending → accepted / rejected / revoked.
struct AccountCollection: Identifiable {
    enum State { case pending, accepted, rejected, revoked }
    let id: String
    var owner: String, name: String, detail: String, tag: String?, discoverable: Bool
    var items: [(account: String, state: State)]
}

struct Product: Identifiable, Hashable {
    var id: String { name }
    var name: String, price: String, image: URL?, tag: String?
}

extension Sample {
    static let creatorArticles: [Article] = [
        Article(id: "g1", author: "mara", title: "How to find your way around our chats", dek: "Four rooms, who can join each one, and how to keep notifications quiet.", hero: pic("ani-door2", 900, 600),
                body: ["A few of you have asked how the chats here work, so this is the short version.", "We keep everything inside qwerty. rather than a separate app. Your replies, your subscription and your chats all live in one place, and you never need another login.", "Announcements is read-only. It's where I post schedule changes and new chats, so it's the one to keep notifications on for.", "To mute a room, long-press it and choose Mute. You'll still see it in the Chats tab, just without the badge."], minutes: 3, date: "Sep 12", guide: true),
        Article(id: "g2", author: "mara", title: "What your subscription includes", dek: "Free, paid and patron, side by side.", hero: pic("ani-cast-sr", 900, 600),
                body: ["Following is free and always will be. You get every other Sunday letter, my notes and the reading room.", "Paid subscribers get every letter, the full archive, audio versions read by me and a seat at the subscribers' table.", "Patrons get all of that, plus a printed zine each season and a say in what the book club reads next."], minutes: 2, date: "Sep 12", guide: true),
        Article(id: "g3", author: "mara", title: "Yours to keep, explained", dek: "If you subscribed when a post went out, it stays yours.", hero: pic("aniroom", 900, 600),
                body: ["If you were a paid subscriber when a post was published, you keep it, even if you cancel later.", "Look for the bookmark on a post. It means you got it as a subscriber, and it isn't going anywhere."], minutes: 2, date: "Sep 12", guide: true),
        Article(id: "a3", author: "theo", title: "A desk is an argument", dek: "Every tool you keep within reach is a claim about the work.", hero: pic("ani-nook", 900, 600),
                body: ["Look at a writer's desk and you can usually guess what they are avoiding.", "Clearing it was not about minimalism. It was about deciding, out loud, what the desk was for."], access: .paid, minutes: 6, date: "Oct 20"),
        Article(id: "a4", author: "noor", title: "Notes in the margin of a borrowed book", dek: "What strangers' pencil marks taught me about translation.", hero: pic("ani-natto2", 900, 600),
                body: ["The copy of Szymborska I borrowed had belonged to at least three people before me. Each of them underlined different lines."], minutes: 7, date: "Oct 24"),
        Article(id: "a5", author: "noor", title: "Ten words with no English twin", dek: "A small dictionary of the untranslatable, and how I fake it anyway.", hero: pic("ani-natto1", 900, 600),
                body: ["Every translator keeps a private list of words that refuse to cross over. Mine has ten on it this year."], access: .paid, minutes: 8, date: "Oct 9"),
        Article(id: "a6", author: "inez", title: "I keep a list of overheard sentences", dek: "Every few months I read the list from the start and try to write a story that could hold one of them.", hero: pic("anilibrary", 900, 600),
                body: ["I keep a list of overheard sentences in the back of my notebook.", "If you have one from this week, reply with it. I promise to treat it gently."], minutes: 3, date: "Oct 27"),
        Article(id: "a7", author: "dami", title: "What the transit levy would actually pay for", dek: "Line by line, the $41 million on November's ballot.", hero: pic("ani-bus14", 900, 600),
                body: ["The levy on next month's ballot is one sentence long. The plan behind it is ninety pages."], minutes: 9, date: "Oct 29"),
        Article(id: "a8", author: "dami", title: "Nine seats, explained", dek: "Who sits on the council, what they've voted for, and how to reach them.", hero: pic("council", 900, 600),
                body: ["Most people can name the mayor. Far fewer can name the council member who decides whether their street gets repaved."], minutes: 6, date: "Oct 14"),
        Article(id: "a9", author: "dami", title: "How a town budget actually gets made", dek: "Four months, nine meetings and one very long spreadsheet.", hero: pic("ani-door3", 900, 600),
                body: ["Most people meet their local budget once a year, as a headline. It starts much earlier, in rooms with bad coffee."], access: .paid, minutes: 14, date: "Sep 30"),
    ]

    static let creators: [String: CreatorInfo] = [
        "mara": CreatorInfo(price: 6, subscribers: "4,210",
            perks: ["Every letter and the full archive", "Audio versions read by Mara", "The subscribers' table and book club"], patron: ["A printed zine each season", "Vote on the next book club pick"],
            start: ["g1", "g2", "g3"],
            media: [
                MediaPost(kind: .video, symbol: "play.fill", source: "PeerTube · video.ani.social", meta: "18:32", title: "A morning at the county library", image: pic("nook"), playable: true),
                MediaPost(kind: .audio, symbol: "headphones", source: "Read by Mara", meta: "22 min", title: "The case for reading slowly, read aloud", image: pic("ani-slow"), playable: true, paid: true),
                MediaPost(kind: .video, symbol: "play.rectangle.fill", source: "YouTube", meta: "9:41", title: "A walk in the fog, then back to the book", image: pic("ani-nightbus"), playable: true),
                MediaPost(kind: .photos, symbol: "photo.on.rectangle", source: "6 photos", meta: "", title: "Ferry Street on a Saturday", image: pic("ani-cast-lt")),
                MediaPost(kind: .art, symbol: "paintbrush.pointed.fill", source: "Photo print", meta: "", title: "Blue table, a print", image: pic("ani-shop-linocut"))],
            chats: [
                ChatRoom(name: "Announcements", detail: "Only Mara posts here. Schedule changes and new rooms.", members: "4.2K", symbol: "megaphone.fill", tint: .link, unread: 1, readOnly: true),
                ChatRoom(name: "The reading room", detail: "Open to everyone. Say what you're reading.", members: "1.2K", symbol: "bubble.left.and.bubble.right.fill", tint: .sage, unread: 4),
                ChatRoom(name: "Subscribers' table", detail: "Drafts, early letters and a monthly Q&A.", members: "612", symbol: "cup.and.saucer.fill", tint: .spine, paid: true),
                ChatRoom(name: "Slow book club", detail: "Middlemarch, one chapter a week through December.", members: "204", symbol: "book.fill", tint: .orange, paid: true, tag: "Season 3")],
            shop: [
                Product(name: "Half-ploughed field, art print", price: "$18", image: pic("ani-shop-journal", 400, 400)),
                Product(name: "Harvest light, art print", price: "$24", image: pic("ani-shop-tote", 400, 400)),
                Product(name: "Blue table, art print", price: "$30", image: pic("ani-shop-linocut", 400, 400), tag: "Limited"),
                Product(name: "Lake shore at dusk, wallpaper pack", price: "$8", image: pic("ani-shop-ebook", 400, 400), tag: "Digital")]),
        "theo": CreatorInfo(price: 5, subscribers: "1,180",
            perks: ["Every notebook entry and the archive", "Line edits on one page a month", "The draft swap"], patron: ["A 30-minute craft call each quarter", "Early access to new prints"],
            chats: [
                ChatRoom(name: "The workbench", detail: "Open to everyone. Share what you're revising.", members: "640", symbol: "bubble.left.and.bubble.right.fill", tint: .sage, unread: 3),
                ChatRoom(name: "Draft swap", detail: "Trade pages with another subscriber each month.", members: "212", symbol: "arrow.left.arrow.right", tint: .spine, paid: true, tag: "Monthly")],
            shop: [
                Product(name: "Petunias, postcard set", price: "$14", image: pic("ani-shop-cards", 400, 400)),
                Product(name: "Forest in fog, art print", price: "$12", image: pic("ani-shop-notebook", 400, 400)),
                Product(name: "City lights, wallpaper pack", price: "$4", image: pic("ani-shop-checklist", 400, 400), tag: "Digital")]),
        "noor": CreatorInfo(price: 5, subscribers: "2,040",
            perks: ["Every post and the full archive", "The complete margin lists", "The translation table"], patron: ["A hand-annotated postcard each season", "Pick a poem for the table"],
            chats: [
                ChatRoom(name: "The margin", detail: "Open to everyone. Post a line you underlined.", members: "1.1K", symbol: "bubble.left.and.bubble.right.fill", tint: .sage, unread: 2),
                ChatRoom(name: "Translation table", detail: "Work through a poem together, one line a week.", members: "318", symbol: "character.bubble.fill", tint: .spine, paid: true, tag: "Weekly")],
            shop: [
                Product(name: "Snowline, art print", price: "$22", image: pic("ani-shop-print", 400, 400)),
                Product(name: "Valley fog, postcard set", price: "$9", image: pic("ani-shop-pencils", 400, 400)),
                Product(name: "Mountain peaks, wallpaper pack", price: "$7", image: pic("ani-shop-epub", 400, 400), tag: "Digital")]),
        "inez": CreatorInfo(subscribers: "890", free: "Every story, note and the overheard thread. Small Rooms is free.",
            chats: [ChatRoom(name: "Overheard", detail: "Post a sentence you heard this week.", members: "410", symbol: "ear.fill", tint: .sage, unread: 5)]),
        "jonah": CreatorInfo(price: 5, subscribers: "3,600",
            perks: ["Every episode ad-free, a day early", "Bonus episodes", "Backstage chat"], patron: ["Your name in the credits", "Suggest a guest"], podcast: "lowtide",
            chats: [
                ChatRoom(name: "Listener lounge", detail: "Talk about this week's episode.", members: "2.8K", symbol: "bubble.left.and.bubble.right.fill", tint: .sage, unread: 12),
                ChatRoom(name: "Backstage", detail: "Rough cuts, guest ideas and outtakes.", members: "940", symbol: "mic.fill", tint: .spine, paid: true)]),
        "dami": CreatorInfo(price: 8, subscribers: "12,400", role: "Local politics editor", org: "commonground", free: "Most stories, notes and the weekly briefing.",
            perks: ["Every story and the full archive", "The Sunday briefing, a day early", "Ask-the-reporter threads"], patron: ["Quarterly newsroom calls", "Your name on the supporters page"], lead: "a10",
            collections: [
                StoryCollection(title: "Transit levy 2026", detail: "Everything on November's $41 million ballot question.", articleIDs: ["a10"], image: pic("ani-bus14", 900, 386)),
                StoryCollection(title: "City hall, explained", detail: "Who decides what, and how to follow along.", articleIDs: ["a9", "a4"], image: pic("council", 900, 386))],
            shop: [
                Product(name: "Deep woods, art print", price: "$22", image: pic("ani-cg-tote", 400, 400)),
                Product(name: "Hill road, postcard set", price: "$14", image: pic("ani-cg-guide", 400, 400)),
                Product(name: "Storm coast, art print", price: "$16", image: pic("ani-cg-mug", 400, 400), tag: "Limited"),
                Product(name: "Marsh at dusk, wallpaper pack", price: "$5", image: pic("ani-cg-pdf", 400, 400), tag: "Digital")],
            server: "social.commonground.news", standards: "commonground.news/standards"),
        "commonground": CreatorInfo(price: 8, subscribers: "12,400", orgType: "Member-funded newsroom", free: "Most stories, notes and the weekly briefing.",
            perks: ["Every story and the full archive", "The Sunday briefing, a day early", "Ask-the-reporter threads"], patron: ["Quarterly newsroom calls", "Your name on the supporters page"], lead: "a10",
            staff: [("dami", "Local politics editor"), ("levybot", "Automated · run by the data desk")],
            server: "social.commonground.news", site: "commonground.news", founded: "2019", standards: "commonground.news/standards"),
    ]

    static func article(_ id: String) -> Article? { articles.first { $0.id == id } }

    // Your own profile (Lina). Featured hashtags and a pinned post are optional: both rows disappear when empty.
    static let featuredTags: [FeaturedTag] = [
        FeaturedTag(name: "middlemarch", posts: 12, lastUsed: "Oct 31"),
        FeaturedTag(name: "books", posts: 31, lastUsed: "Oct 30"),
        FeaturedTag(name: "slowreading", posts: 9, lastUsed: "Oct 22")]
    static let pinnedNote: String? = "m1"

    /// Banners (Mastodon `header`, 3:1). Optional: a profile without one looks as before. Same accounts as the PWA and the mock.
    static let banners: [String: URL?] = ["lina": pic("ani-lina-banner", 1200, 800), "mara": pic("qwerty-ban-2", 900, 300),
                                          "luca": pic("qwerty-ban-3", 900, 300), "ruth": pic("qwerty-ban-4", 900, 300)]
    static func banner(_ id: String) -> URL? { banners[id] ?? nil }
    /// Featured hashtags on other people's profiles (Mastodon `featured_tags`; up to 10 each). Yours are `featuredTags`.
    static let featuredTagsByWriter: [String: [FeaturedTag]] = [
        "mara": [FeaturedTag(name: "craft", posts: 14, lastUsed: "Nov 2"), FeaturedTag(name: "amwriting", posts: 6, lastUsed: "Oct 19")],
        "theo": [FeaturedTag(name: "craft", posts: 22, lastUsed: "Nov 4"), FeaturedTag(name: "writing", posts: 17, lastUsed: "Nov 1")],
        "noor": [FeaturedTag(name: "bookshops", posts: 9, lastUsed: "Oct 28"), FeaturedTag(name: "slowmedia", posts: 5, lastUsed: "Oct 12")],
        "luca": [FeaturedTag(name: "filmmaking", posts: 11, lastUsed: "Nov 3"), FeaturedTag(name: "longtake", posts: 8, lastUsed: "Oct 27"), FeaturedTag(name: "classicfilm", posts: 4, lastUsed: "Oct 9")],
        "dami": [FeaturedTag(name: "libraries", posts: 12, lastUsed: "Nov 1"), FeaturedTag(name: "localnews", posts: 7, lastUsed: "Oct 30")],
        "jonah": [FeaturedTag(name: "lowtideradio", posts: 19, lastUsed: "Nov 4")],
        "inez": [FeaturedTag(name: "readathon", posts: 6, lastUsed: "Oct 25"), FeaturedTag(name: "nature", posts: 3, lastUsed: "Oct 14")]]
    static func featuredTags(for id: String) -> [FeaturedTag] { id == "lina" ? featuredTags : featuredTagsByWriter[id] ?? [] }
    static let bookmarkedArticles = ["a1", "a3"]
    static let bookmarkedNotes = ["n1", "n4"]
    static let accountCollections: [AccountCollection] = [
        AccountCollection(id: "l1", owner: "lina", name: "Small presses I read", detail: "Independent publications I'd happily pay for twice.", tag: "books", discoverable: true,
                          items: [("theo", .accepted), ("noor", .accepted), ("inez", .accepted), ("mara", .accepted), ("jonah", .pending)]),
        AccountCollection(id: "l2", owner: "lina", name: "Slow internet", detail: "People who post rarely and well.", tag: "writing", discoverable: false,
                          items: [("sam", .accepted), ("kit", .accepted), ("inez", .pending)])]
}
