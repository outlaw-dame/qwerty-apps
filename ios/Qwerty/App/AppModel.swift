import SwiftUI
import Observation

enum AppTab: Hashable { case home, read, casts, activity, communities, profile, search }

/// Everything the UI needs to share. Navigation state lives here (not in views)
/// so folding/unfolding iPhone Duo, which resizes the scene mid-session,
/// never drops the person's place.
@Observable @MainActor
final class AppModel {
    var tab: AppTab = .home
    var homeFeed: HomeFeed = .subscriptions
    var homeSelection: Route?
    var readSelection: Route?
    var castsSelection: Route?
    var activitySelection: Route?
    var profileSelection: Route?

    var appearance = Appearance.load()
    /// Post replies: Cards (3c) by default. Also reads "-qwerty-thread <style>" launch args.
    var threadStyle = ThreadStyle(rawValue: UserDefaults.standard.string(forKey: "qwerty-thread") ?? "") ?? .cards {
        didSet { UserDefaults.standard.set(threadStyle.rawValue, forKey: "qwerty-thread") }
    }
    /// Article responses: Footnote sheet (3b) by default.
    var responseStyle = ThreadStyle(rawValue: UserDefaults.standard.string(forKey: "qwerty-responses") ?? "") ?? .footnote {
        didSet { UserDefaults.standard.set(responseStyle.rawValue, forKey: "qwerty-responses") }
    }
    var onboarded = UserDefaults.standard.bool(forKey: "qwerty-onboarded")
    /// Newsfeed (notes and long reads in one tab: Subscriptions / For you / Saved) is the default, as in the PWA.
    /// Home + Read keeps the two tabs: Settings → Appearance → Feed layout.
    var feedLayout = FeedLayout(rawValue: UserDefaults.standard.string(forKey: "qwerty-feed-layout") ?? "") ?? .newsfeed {
        didSet {
            UserDefaults.standard.set(feedLayout.rawValue, forKey: "qwerty-feed-layout")
            if feedLayout == .homeRead, homeFeed == .saved { homeFeed = .subscriptions }
            if feedLayout == .newsfeed, tab == .read { tab = .home }
        }
    }
    /// Stories saved for later without opening them (Newsfeed → Saved, and your Bookmarks): id → when saved.
    var savedArticles: [String: Date] = AppModel.loadSavedArticles() {
        didSet { UserDefaults.standard.set(savedArticles.mapValues(\.timeIntervalSince1970), forKey: "qwerty-saved-stories") }
    }
    private static func loadSavedArticles() -> [String: Date] {
        let raw = UserDefaults.standard.dictionary(forKey: "qwerty-saved-stories") as? [String: Double] ?? [:]
        return raw.mapValues { Date(timeIntervalSince1970: $0) }
    }

    var following: Set<String> = ["mara", "theo", "noor", "jonah"]
    var paidSubs: Set<String> = ["mara"]
    var requested: Set<String> = []
    var liked: Set<String> = []
    var reposted: Set<String> = []
    var bookmarked: Set<String> = []
    var muted: [String: Date?] = [:]
    var blocked: Set<String> = []
    /// Keyword and topic filters (Model/ContentFilter.swift). Topic filters run on the device through topicIndex.
    var filters: [ContentFilter] = ContentFilter.seed
    var topicIndex = TopicIndex()
    var topicsOn = false {
        didSet { if topicsOn { topicIndex.start(notes: Sample.notes, filters: filters) } else { topicIndex.stop() } }
    }

    /// Settings → Intelligence (Model/AI/Intelligence.swift) and Settings → Notifications from (Model/NotificationPolicy.swift).
    var intelligence = Intelligence()
    var notificationPolicy = NotificationPolicy()
    var heldAccepted: Set<String> = []
    var heldDismissed: Set<String> = []
    var translateTo: String?
    struct Translation: Hashable { var text: String?; var by = ""; var lang = ""; var error: String? }
    var translations: [String: Translation] = [:]
    var player = PlayerModel()
    var composer: ComposerDraft?
    var toast: Toast?
    var viewer: Viewer?
    /// One sheet at a time, presented from RootView (see AppSheet).
    var sheet: AppSheet?

    /// Save or unsave a story, with Undo.
    func toggleSaved(_ id: String, quiet: Bool = false) {
        let on = savedArticles[id] == nil
        if on { savedArticles[id] = .now } else { savedArticles[id] = nil }
        if !quiet { showToast(on ? "Saved for later." : "Removed from saved.") { [weak self] in self?.toggleSaved(id, quiet: true) } }
    }
    /// Saved stories, newest first.
    var savedArticleIDs: [String] { savedArticles.sorted { $0.value > $1.value }.map(\.key).filter { Sample.article($0) != nil } }

    func toggle(_ kp: ReferenceWritableKeyPath<AppModel, Set<String>>, _ id: String) {
        if self[keyPath: kp].contains(id) { self[keyPath: kp].remove(id) } else { self[keyPath: kp].insert(id) }
    }

    /// Access gate for paid / followers-only notes (PWA canSee).
    func canSee(_ n: Note, as audience: Note.Audience? = nil) -> Bool {
        switch audience ?? n.audience {
        case .everyone: true
        case .paid: n.author == "lina" || paidSubs.contains(n.author)
        case .followers: n.author == "lina" || following.contains(n.author) || paidSubs.contains(n.author)
        }
    }

    /// Popular = likes + replies + quote posts + reposts, counting your own.
    func score(_ r: Reply) -> Int {
        r.likes + r.total + r.quotes + r.reposts + (liked.contains(r.id) ? 1 : 0) + (reposted.contains(r.id) ? 1 : 0)
    }
    func sorted(_ rs: [Reply], _ sort: ReplySort) -> [Reply] {
        sort == .oldest ? rs : rs.enumerated().sorted { (score($1.element), $0.offset) < (score($0.element), $1.offset) }.map(\.element)
    }

    /// qwerty://writer/mara, qwerty://tag/writing … pushed onto the current tab's detail.
    func open(_ url: URL) -> OpenURLAction.Result {
        guard url.scheme == "qwerty" else { return .systemAction }
        let v = url.lastPathComponent
        let r: Route? = switch url.host() {
            case "writer": .writer(v)
            case "tag": .tag(v)
            case "note": .note(v)
            case "article": .article(v)
            case "edits": .edits(v)
            default: nil
        }
        guard let r else { return .discarded }
        push(r)
        return .handled
    }
    func push(_ r: Route) {
        switch tab {
        case .read: readSelection = r
        case .casts: castsSelection = r
        case .activity: activitySelection = r
        case .profile: profileSelection = r
        default: tab = .home; homeSelection = r
        }
    }

    func toggleFollow(_ w: Writer) {
        if following.contains(w.id) { following.remove(w.id); return }
        if requested.contains(w.id) { requested.remove(w.id); return }
        if w.locked { requested.insert(w.id) } else { following.insert(w.id) }
    }
    func hides(_ id: String) -> Bool { blocked.contains(id) || isMuted(id) }
    /// The strongest filter that applies in this context: hide > warn > blur; a keyword wins over a topic at the same level.
    /// Your own posts are never filtered.
    func filterHit(_ n: Note, in ctx: FilterContext) -> FilterHit? {
        guard n.author != "lina" else { return nil }
        let rank: [ContentFilter.Action: Int] = [.hide: 3, .warn: 2, .blur: 1]
        let tk = FilterMatcher.tokens(FilterMatcher.source(n))
        var best: FilterHit?
        for f in filters where f.isActive && f.context.contains(ctx) {
            let post = f.statuses.contains(n.id)
            if !post && f.exceptFollowing && (following.contains(n.author) || paidSubs.contains(n.author)) { continue }
            let why: FilterHit.Why?
            if post { why = .post }
            else if f.isTopic { why = topicIndex.hit(f, n.id) }
            else { why = f.matchWords.first { FilterMatcher.matches($0.word, wholeWord: $0.whole, in: tk, tagsOnly: f.tagsOnly) }.map { .keyword($0.word) } }
            guard let why else { continue }
            let h = FilterHit(filter: f, action: f.action, why: why)
            if let b = best {
                let r = rank[h.action] ?? 0, rb = rank[b.action] ?? 0
                if r > rb || (r == rb && b.filter.isTopic && !f.isTopic) { best = h }
            } else { best = h }
        }
        return best
    }
    /// "Not about <topic>" on a filtered post, with Undo.
    func notAbout(_ filterID: String, _ noteID: String) {
        guard let i = filters.firstIndex(where: { $0.id == filterID }) else { return }
        filters[i].notAbout.insert(noteID)
        showToast("Posts like this won’t count as \(filters[i].title).") { [weak self] in
            guard let self, let j = self.filters.firstIndex(where: { $0.id == filterID }) else { return }
            self.filters[j].notAbout.remove(noteID)
        }
    }
    /// "Filter this post": add it to a keyword filter, or to "Posts you filtered" (Hide), with Undo.
    func filterPost(_ noteID: String, into filterID: String?) {
        let pid = Sample.note(noteID)?.repostOf ?? noteID
        if let filterID, let i = filters.firstIndex(where: { $0.id == filterID }) {
            filters[i].statuses.append(pid)
            showToast("Post added to “\(filters[i].title)”.") { [weak self] in if let self, let j = self.filters.firstIndex(where: { $0.id == filterID }) { self.filters[j].statuses.removeAll { $0 == pid } } }
        } else {
            if let i = filters.firstIndex(where: { $0.id == "fposts" }) { filters[i].statuses.append(pid) }
            else { var f = ContentFilter(id: "fposts", title: "Posts you filtered", action: .hide); f.statuses = [pid]; filters.append(f) }
            showToast("Post hidden.") { [weak self] in if let self, let j = self.filters.firstIndex(where: { $0.id == "fposts" }) { self.filters[j].statuses.removeAll { $0 == pid } } }
        }
    }
    /// What other Mastodon apps on the account see (send to the server's /api/v2/filters).
    var mastodonFilters: [ContentFilter.MastodonFilter] { filters.compactMap(\.mastodonEntity) }
    /// Topic filters follow Settings → Intelligence → Embeddings.
    func refreshTopicSource() {
        let p = intelligence.embeddingProvider, ai = intelligence
        if p != nil { topicIndex.remote = { @Sendable texts in try await ai.embed(texts) } } else { topicIndex.remote = nil }
        topicIndex.remoteName = p?.name
        if topicsOn { topicIndex.stop(); topicIndex.start(notes: Sample.notes, filters: filters) }
    }
    /// Translate with the translator chosen in Settings → Intelligence.
    func translate(_ n: Note) {
        guard let code = translateTo else { sheet = .translateTo(n.id); return }
        let name = ["es": "Español", "fr": "Français", "de": "Deutsch", "pt": "Português", "ja": "日本語", "en": "English"][code] ?? code
        translations[n.id] = Translation(lang: name)
        Task {
            do { let r = try await intelligence.translate(n.text, to: (code, name)); translations[n.id] = Translation(text: r.text, by: r.by, lang: name) }
            catch { translations[n.id] = Translation(lang: name, error: error.localizedDescription) }
        }
    }
    func isMuted(_ id: String) -> Bool {
        guard let entry = muted[id] else { return false }
        guard let until = entry else { return true }
        if until < .now { muted[id] = nil; return false }
        return true
    }
    func finishOnboarding() {
        onboarded = true
        UserDefaults.standard.set(true, forKey: "qwerty-onboarded")
    }
}

/// Sheet router: every app-level sheet goes through `model.sheet` so only one is up at a time
/// and Duo / iPad can place them consistently. Composer and media viewer keep their own slots.
enum AppSheet: Identifiable, Hashable {
    case responses(String), summary(String, conversation: Bool), translateTo(String), filterPost(String)
    var id: String {
        switch self {
        case .responses(let a): "responses-\(a)"
        case .summary(let n, let c): "summary-\(n)-\(c)"
        case .translateTo(let n): "translate-\(n)"
        case .filterPost(let n): "filter-\(n)"
        }
    }
    @MainActor @ViewBuilder var content: some View {
        switch self {
        case .responses(let a): ResponsesSheet(articleID: a)
        case .summary(let n, let c): SummarySheet(noteID: n, conversation: c)
        case .translateTo(let n): TranslateToSheet(noteID: n)
        case .filterPost(let n): FilterPostSheet(noteID: n)
        }
    }
}

enum HomeFeed: String, CaseIterable, Identifiable {
    case subscriptions = "Subscriptions", forYou = "For you", saved = "Saved"
    var id: String { rawValue }
    /// Saved is a Newsfeed segment; Home + Read has the first two.
    static func segments(_ layout: FeedLayout) -> [HomeFeed] { layout == .newsfeed ? allCases : [.subscriptions, .forYou] }
}

enum FeedLayout: String, CaseIterable, Identifiable {
    case newsfeed, homeRead
    var id: String { rawValue }
    var label: String { self == .newsfeed ? "Newsfeed" : "Home + Read" }
}

/// Destinations shared by every tab's split view and by the Post window.
enum Route: Hashable, Codable {
    case note(String), article(String), writer(String), tag(String), episode(String), edits(String)

    @MainActor @ViewBuilder var destination: some View {
        switch self {
        case .note(let id): NoteDetailView(noteID: id)
        case .article(let id): ArticleView(articleID: id)
        case .writer(let id): ProfileView(writerID: id)
        case .tag(let t): TagFeedView(tag: t)
        case .episode(let id): EpisodeView(episodeID: id)
        case .edits(let id): EditHistoryView(noteID: id)
        }
    }
}
