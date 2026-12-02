import Foundation

/// Notifications from people you haven't chosen, as Mastodon's notification policy (4.3+, NotifyService): each group is
/// Accept, Filter (held in Filtered notifications) or Drop. Drop wins over Filter. New accounts, private mentions,
/// limited and automated accounts count only when you don't follow the sender; "don't follow you" includes follows
/// under 3 days old. Only Mastodon's filterable kinds are held back; payments and posts from subscriptions always come.
struct NotificationPolicy: Codable, Equatable {
    enum Level: String, Codable, CaseIterable, Identifiable { case accept, filter, drop; var id: String { rawValue }; var label: String { rawValue.capitalized } }
    enum Group: String, CaseIterable, Identifiable {
        case notFollowing, notFollowers, newAccounts, privateMentions, limited, bots
        var id: String { rawValue }
        var label: String {
            switch self {
            case .notFollowing: "People you don’t follow"
            case .notFollowers: "People who don’t follow you"
            case .newAccounts: "New accounts"
            case .privateMentions: "Unsolicited private mentions"
            case .limited: "Accounts limited by moderators"
            case .bots: "Automated accounts"
            }
        }
        var detail: String? {
            switch self {
            case .notFollowers: "Including people who followed you in the last 3 days."
            case .newAccounts: "Made in the last 30 days."
            case .privateMentions: "Private mentions that aren’t replies to you."
            default: nil
            }
        }
        var reason: String {
            switch self {
            case .notFollowing: "You don’t follow them"
            case .notFollowers: "They don’t follow you"
            case .newAccounts: "New account"
            case .privateMentions: "Private mention"
            case .limited: "Limited by moderators"
            case .bots: "Automated account"
            }
        }
    }
    /// Mastodon's defaults, except new accounts, which Qwerty filters by default.
    var levels: [String: Level] = [Group.notFollowing.rawValue: .accept, Group.notFollowers.rawValue: .accept, Group.newAccounts.rawValue: .filter,
                                   Group.privateMentions.rawValue: .filter, Group.limited.rawValue: .filter, Group.bots.rawValue: .accept]
    subscript(_ g: Group) -> Level { get { levels[g.rawValue] ?? .accept } set { levels[g.rawValue] = newValue } }

    struct Sender { var youFollow: Bool; var followsYou: Bool; var newAccount = false; var limited = false; var bot = false }
    enum Kind: String { case like, repost, follow, subscribe, reply, mention, quote, collection, payment, post, poll }
    static let filterable: Set<Kind> = [.like, .repost, .follow, .subscribe, .reply, .mention, .quote, .collection]
    struct Verdict { var level: Level; var reasons: [String] }

    func verdict(_ kind: Kind, from s: Sender, privateMention: Bool = false) -> Verdict? {
        guard Self.filterable.contains(kind) else { return nil }
        let hits: [(Group, Bool)] = [(.notFollowing, !s.youFollow), (.notFollowers, !s.followsYou), (.newAccounts, s.newAccount && !s.youFollow),
                                     (.privateMentions, privateMention && !s.youFollow), (.limited, s.limited && !s.youFollow), (.bots, s.bot && !s.youFollow)]
        for level in [Level.drop, .filter] {
            let r = hits.filter { $0.1 && self[$0.0] == level }.map { $0.0.reason }
            if !r.isEmpty { return Verdict(level: level, reasons: r) }
        }
        return nil
    }
}

/// Sample held notifications for the Activity tab (same people as the PWA and the mock).
struct HeldNotification: Identifiable, Hashable {
    let id: String
    var name: String
    var handle: String
    var text: String
    var privateMention = false
    var newAccount = false
    static let samples: [HeldNotification] = [
        HeldNotification(id: "quill", name: "Quill & Ash", handle: "@quill@mastodon.online", text: "@lina would you review our new zine? Free copy attached.", privateMention: true),
        HeldNotification(id: "deals", name: "deals4readers", handle: "@deals@newbooks.example", text: "@lina 70% off audiobooks today only.", newAccount: true)
    ]
}
