import Foundation

/// Demo content mirroring the PWA. Replace with the Mastodon / ActivityPub client.
enum Sample {
    /// Memoji-style placeholders until people pick their own Memoji in Edit profile.
    /// Bundled copies first (the PWA's media folder, same names), the original addresses as a fallback.
    static func memo(_ n: Int) -> URL? { PWA.local("media/avatars/memo/memo_\(n).avif") ?? URL(string: "https://cdn.jsdelivr.net/gh/alohe/avatars/png/memo_\(n).png") }
    static func pic(_ seed: String, _ w: Int = 600, _ h: Int = 450) -> URL? { PWA.local("media/photos/\(seed)-\(w)x\(h).avif") ?? URL(string: "https://picsum.photos/seed/\(seed)/\(w)/\(h)") }
    static func on(_ y: Int, _ m: Int, _ d: Int, _ h: Int, _ min: Int) -> Date {
        Calendar.current.date(from: DateComponents(year: y, month: m, day: d, hour: h, minute: min)) ?? .now
    }

    /// Who subscribes to whom (author → reader → tier). Mirrors the mock's SUBTIER.
    static let subscribers: [String: [String: SubTier]] = [
        "mara": ["theo": .paid, "noor": .paid, "lina": .paid, "sam": .free, "kit": .free, "inez": .free],
    ]
    static func subTier(_ reader: String, of author: String) -> SubTier? { reader == author ? nil : subscribers[author]?[reader] }

    private static let legacyWriters: [String: Writer] = Dictionary(uniqueKeysWithValues: [
        Writer(id: "mara", name: "Mara Okafor", handle: "@maraokafor@ani.social", bio: "Essays on attention, rest and the rooms we read in. A new letter every other Sunday.", avatar: pic("mara", 200, 200), kind: .creator, verified: true, publication: "The Slow Hour"),
        Writer(id: "theo", name: "Theo Lindqvist", handle: "@theo@writing.exchange", bio: "A working notebook on craft, tools and the small mechanics of writing.", avatar: pic("theo", 200, 200), kind: .creator, publication: "Field Notes"),
        Writer(id: "noor", name: "Noor Haddad", handle: "@noorhaddad@ani.social", bio: "Reading notes from the edges of the page. Poetry, translation and the occasional rant.", avatar: pic("noor", 200, 200), kind: .creator, publication: "Marginalia"),
        Writer(id: "jonah", name: "Jonah Reyes", handle: "@jreyes@mastodon.social", bio: "A weekly conversation about independent media and the people making it.", avatar: pic("jonah", 200, 200), kind: .creator, publication: "Night Shift"),
        Writer(id: "inez", name: "Inez Calloway", handle: "@inez@mastodon.social", bio: "Short fiction and long walks. Mostly written on the bus.", avatar: pic("inez", 200, 200), kind: .writer, locked: true, publication: "Small Rooms"),
        Writer(id: "dami", name: "Dami Adeyemi", handle: "@dami@social.commonground.news", bio: "Local politics, slowly explained. Council meetings so you don't have to.", avatar: pic("dami", 200, 200), kind: .journalist, verified: true),
        Writer(id: "commonground", name: "Common Ground", handle: "@commonground@social.commonground.news", bio: "Independent, member-funded local news for the city and county. Reporting since 2019.", avatar: pic("cg", 200, 200), kind: .org, verified: true),
        Writer(id: "levybot", name: "Levy Tracker", handle: "@levytracker@social.commonground.news", bio: "Posts every new filing, poll and council vote on the 2026 transit levy within the hour. Run by the Common Ground data desk.", kind: .bot),
        Writer(id: "lina", name: "Lina Sato", handle: "@lina@ani.social", bio: "Notes from a reader learning to write.", avatar: memo(2), kind: .writer, avatarTint: "#F6E2C8"),
        Writer(id: "sam", name: "Sam Whitfield", handle: "@sam@mastodon.social", bio: "Reading Middlemarch very slowly with strangers. Bus driver by day.", avatar: memo(14), avatarTint: "#E4DCF7"),
        Writer(id: "kit", name: "Kit Moreau", handle: "@kit@mastodon.art", bio: "Illustrator. Night buses and paperbacks.", avatar: memo(8), avatarTint: "#D8E3F2"),
    ].map { ($0.id, $0) })

    private static let legacyNotes: [Note] = [
        Note(id: "n1", author: "mara", text: "Drafting Sunday's letter in the library again. The radiators here clank like they're applauding. #amwriting", at: .now.addingTimeInterval(-1800), media: [Media(url: pic("nook")!, alt: "Looking up inside a library at a curved wall of bookshelves packed with colourful spines, a metal railing along the walkway beside it and daylight coming in from above.")], counts: (12, 4, 88)),
        Note(id: "n2", author: "theo", text: "The bakery on Mill Street still writes the day's bread on a chalkboard. Notes from the drive up the valley in Friday's letter.", at: .now.addingTimeInterval(-5400), counts: (3, 2, 41)),
        Note(id: "n3", author: "dami", text: "New: the council's housing levy vote moved to Thursday. What it means for renters in the east ward.", at: .now.addingTimeInterval(-7200), counts: (21, 30, 140), replyPolicy: .following),
        Note(id: "n4", author: "noor", text: "On translating silence: three ways a comma can carry grief.", at: .now.addingTimeInterval(-14000), cw: "Grief, loss", counts: (8, 1, 63)),
        Note(id: "n5", author: "levybot", text: "Filed: East ward levy amendment 14-B, +0.4%.", at: .now.addingTimeInterval(-20000)),
        Note(id: "n8", author: "lina", text: "Hi, I'm Lina. I read slowly and write down what stays. Start with my #middlemarch notes, one chapter a week.", at: .now.addingTimeInterval(-5_200_000), counts: (6, 3, 54)),
        Note(id: "n9", author: "lina", text: "Chapter 11 and Dorothea has finally noticed the wallpaper. So have I. #middlemarch #books", at: .now.addingTimeInterval(-260_000), counts: (4, 1, 27)),
        Note(id: "n6", author: "mara", text: "For paid subscribers: the full reading list from this month's essay.", at: .now.addingTimeInterval(-30000), audience: .paid, edits: 2),
    ]

    private static let legacyArticles: [Article] = [
        Article(id: "a1", author: "mara", title: "The case for reading slowly", dek: "Speed was never the point. On relearning how to stay with a page.", hero: pic("ani-slow", 1200, 800),
                body: ["There is a chair by the window in the county library that gets the afternoon light for about forty minutes. I have started planning my week around it.",
                       "For most of the last decade I read the way I scrolled: fast, hungry, and with a faint sense that I was falling behind. I finished books the way you finish a chore. Somewhere along the way I stopped remembering them.",
                       "This winter I tried something smaller. One chapter a day, no more. A pencil, a notebook, and the rule that I could not pick up my phone until the chapter was done.",
                       "The first week was uncomfortable in the way that quiet is uncomfortable when you are not used to it. By the third week, sentences began to land differently. I noticed rhythm. I noticed when a writer was tired.",
                       "Slowness is not a virtue on its own. It is a condition — a room you make for attention to walk into. Most of our tools are designed to keep that room crowded.",
                       "What I am proposing is not a detox, and certainly not a purity test. It is a practice: a small, repeatable way of telling the work in front of you that it has your whole self, for a while."], minutes: 11, date: "Oct 28", published: on(2026, 11, 1, 9, 14)),
        Article(id: "a2", author: "dami", coAuthor: "commonground", title: "Who pays the levy", dek: "A ward-by-ward look at Thursday's vote.", hero: pic("ani-door3", 1200, 800),
                body: ["The levy is small on paper.", "In the east ward it lands on renters first."], access: .paid, minutes: 5, date: "Oct 30", published: on(2026, 10, 30, 7, 30)),
    ] + creatorArticles

    private static let legacyShows: [Show] = [
        Show(id: "nightshift", title: "Night Shift", host: "jonah", art: pic("nightshift", 400, 400), tone: "#2B2F4A"),
        Show(id: "longtake", title: "Long Take", host: "mara", art: pic("longtake", 400, 400), tone: "#4A2B2B"),
    ]

    private static let legacyEpisodes: [Episode] = [
        Episode(id: "e1", show: "nightshift", title: "The 3 a.m. bakers", summary: "Jonah spends a night with the people who make the morning.", minutes: 42,
                audio: URL(string: "https://example.com/e1.mp3"),
                chapters: [("Arrival", 0), ("The first proof", 9), ("Ovens", 21), ("Dawn", 35)],
                transcript: [(0, "It's ten past two and the street is empty."), (12, "Inside, the radio is already on."), (30, "Flour gets everywhere. You stop noticing.")]),
        Episode(id: "e2", show: "longtake", title: "Reading aloud", summary: "Mara on why we stopped, and why we're starting again.", minutes: 28,
                video: URL(string: "https://example.com/e2.m3u8")),
    ]

    // PWA data (Resources/sample.json) wins; the older native-only demo content fills gaps.
    static let writers: [String: Writer] = PWA.writers().merging(legacyWriters) { pwa, _ in pwa }.merging(Flipboard.writers) { have, _ in have }
    static let notes: [Note] = merge(PWA.notes(), legacyNotes)
    static let articles: [Article] = merge(PWA.articles(), legacyArticles)
    static let shows: [Show] = merge(PWA.shows(), legacyShows.filter { $0.id != "nightshift" })
    static let episodes: [Episode] = PWA.episodes()
    static let edits: [String: [EditVersion]] = PWA.edits()
    /// Home feeds in PWA order (N.subs, N.popular).
    static let feeds: [HomeFeed: [String]] = [.subscriptions: PWA.feed("subs"), .forYou: PWA.feed("popular")]
    static func note(_ id: String) -> Note? { notes.first { $0.id == id } }
    private static func merge<T: Identifiable>(_ a: [T], _ b: [T]) -> [T] where T.ID == String {
        let ids = Set(a.map(\.id)); return a + b.filter { !ids.contains($0.id) }
    }

    /// Flipboard pack members the person followed have their handle as id; they get a name drawn from it.
    static func writer(_ id: String) -> Writer {
        writers[id] ?? (id.hasPrefix("@") ? Flipboard.writer(handle: id) : Writer(id: id, name: id, handle: "@\(id)", bio: ""))
    }
    static func show(_ id: String) -> Show? { shows.first { $0.id == id } }
}
