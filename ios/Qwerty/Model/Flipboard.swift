import Foundation

/// Flipboard accounts, magazines and starter packs, read from `Resources/flipboard.json`.
/// That file is generated from the PWA by `ios/tools/export-flipboard.mjs`; change the PWA and re-run
/// the script rather than editing the JSON. The app never contacts flipboard.com: avatars are either
/// initials drawn on the device or photos that ship in `Resources/media`.
enum Flipboard {
    struct Avatar: Decodable, Hashable {
        var initials: String?, bg: String?, fg: String?
        var media: String?
    }

    /// A `W` account in the PWA (Mike McCue and the five magazines).
    struct Account: Decodable, Identifiable, Hashable {
        var id: String, name: String, handle: String, bio: String
        var avatar: Avatar?
        var magazine: Bool
        var curator: String?, curatorHandle: String?
        var noFeaturePolicy: Bool
        var since: String?
    }

    /// A suggested account from the PWA's onboarding list (`CREATORS`).
    struct Creator: Decodable, Identifiable, Hashable {
        var id: String, kind: String, name: String, handle: String, bio: String
        var avatar: Avatar?
        var tags: [String]
        var magazine: Bool, verified: Bool, desk: Bool
    }

    /// A starter pack. `by` is the creator's handle, or empty when the pack has no single creator. `members` lists up to 25 handles; `total` is how many accounts matched.
    struct Pack: Decodable, Identifiable, Hashable {
        var id: String, name: String, by: String, bio: String
        var tags: [String]
        var members: [String]
        var total: Int
    }

    struct Catalog: Decodable {
        var magazineHandles: [String]
        var accounts: [Account]
        var creators: [Creator]
        var packs: [Pack]
        static let empty = Catalog(magazineHandles: [], accounts: [], creators: [], packs: [])
    }

    static func decode(_ data: Data) -> Catalog? { try? JSONDecoder().decode(Catalog.self, from: data) }

    static let catalog: Catalog = {
        guard let url = Bundle.main.url(forResource: "flipboard", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return .empty }
        return decode(data) ?? .empty
    }()

    // MARK: Writers

    private static func photo(_ a: Avatar?) -> URL? { a?.media.flatMap { PWA.local($0) } }
    private static func initials(_ a: Avatar?) -> InitialsStyle? {
        guard let t = a?.initials, let bg = a?.bg, let fg = a?.fg else { return nil }
        return InitialsStyle(text: t, bg: bg, fg: fg)
    }

    static func writer(_ a: Account) -> Writer {
        var w = Writer(id: a.id, name: a.name, handle: a.handle, bio: a.bio, avatar: photo(a.avatar), kind: .person)
        w.since = a.since; w.magazine = a.magazine
        w.curator = a.curator; w.curatorHandle = a.curatorHandle
        w.initialsStyle = initials(a.avatar)
        return w
    }

    static func writer(_ c: Creator) -> Writer {
        let kind: Writer.Kind = c.kind == "org" ? .org : c.kind == "writer" ? .writer : c.kind == "creator" ? .creator : .person
        var w = Writer(id: c.id, name: c.name, handle: c.handle, bio: c.bio, avatar: photo(c.avatar), kind: kind, verified: c.verified)
        w.magazine = c.magazine
        w.initialsStyle = initials(c.avatar)
        return w
    }

    /// Accounts that join the app's own sample people (the PWA's `W`).
    /// If the data ever repeats an id, the first entry wins (the exporter refuses duplicates, this keeps the app from trapping at launch).
    static let writers: [String: Writer] = Dictionary(catalog.accounts.map { ($0.id, writer($0)) }, uniquingKeysWith: { first, _ in first })

    /// A pack member by handle: the PWA account if there is one, else the onboarding entry,
    /// else a plain name taken from the handle (most pack members have no entry of their own).
    static func writer(handle: String) -> Writer {
        let key = handle.lowercased()
        if let a = catalog.accounts.first(where: { $0.handle.lowercased() == key }) { return writer(a) }
        if let c = catalog.creators.first(where: { $0.handle.lowercased() == key }) { return writer(c) }
        let local = handle.split(separator: "@").first.map(String.init) ?? handle
        var w = Writer(id: handle, name: local.replacingOccurrences(of: "_", with: " ").replacingOccurrences(of: "-", with: " "), handle: handle, bio: "")
        w.magazine = catalog.magazineHandles.contains(handle)
        return w
    }

    // MARK: Packs

    /// Packs whose tags include one of the chosen topics (case-insensitive), in catalog order.
    static func packs(for topics: Set<String>) -> [Pack] {
        let want = Set(topics.map { $0.lowercased() })
        guard !want.isEmpty else { return [] }
        return catalog.packs.filter { p in p.tags.contains { want.contains($0.lowercased()) } }
    }
}
