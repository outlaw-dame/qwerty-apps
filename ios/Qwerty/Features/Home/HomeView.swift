import SwiftUI

/// First tab. Newsfeed (default): notes and long reads in one feed, segments Subscriptions / For you / Saved.
/// Each feed opens with its lead story, then a long read after every second note (PWA `nfFeed`, mock `nfArt`).
/// Home + Read (the option): notes only, Subscriptions / For you; stories live in the Read tab.
struct HomeView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p

    /// Long reads per feed: the PWA's picks (ids it doesn't have are skipped).
    static let picks: [HomeFeed: [String]] = [.subscriptions: ["a1", "a2", "a7", "a5", "a8", "a3"], .forYou: ["a6", "a11", "a4", "a3"]]

    private enum Item: Identifiable {
        case lead(Article), story(Article), note(Note, Int), suggest
        var id: String {
            switch self {
            case .lead(let a): "lead-\(a.id)"
            case .story(let a): "story-\(a.id)"
            case .note(let n, _): "note-\(n.id)"
            case .suggest: "suggest"
            }
        }
    }

    var body: some View {
        @Bindable var model = model
        let newsfeed = model.feedLayout == .newsfeed
        SplitRoot(selection: $model.homeSelection, empty: newsfeed ? "Pick a note or a story to read it here." : "Pick a note to read it here.") {
            List(selection: $model.homeSelection) {
                Picker("Feed", selection: $model.homeFeed) {
                    ForEach(HomeFeed.segments(model.feedLayout)) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .listRowSeparator(.hidden).listRowBackground(Color.clear)

                if model.homeFeed == .saved {
                    savedList
                } else {
                    ForEach(items) { item in
                        switch item {
                        case .lead(let a):
                            FeedLeadCard(article: a).tag(Route.article(a.id))
                                .listRowInsets(.init(top: 2, leading: 16, bottom: 18, trailing: 16)).listRowBackground(p.bg)
                        case .story(let a):
                            FeedStoryCard(article: a).tag(Route.article(a.id))
                                .listRowInsets(.init(top: 14, leading: 20, bottom: 18, trailing: 20)).listRowBackground(p.bg)
                        case .note(let n, _):
                            NoteRow(note: n, context: model.homeFeed == .subscriptions ? .home : .publicFeeds).tag(Route.note(n.repostOf ?? n.id))
                                .listRowInsets(.init()).listRowBackground(p.bg)
                        case .suggest:
                            SuggestedCarousel(context: model.homeFeed == .subscriptions ? .subscriptions : .forYou)
                        }
                    }
                }
            }
            .listStyle(.plain).paper()
            .navigationTitle(newsfeed ? "Newsfeed" : "Home")
            .toolbar { ComposeToolbar() }
            .refreshable {}
        }
    }

    @ViewBuilder private var savedList: some View {
        let ids = model.savedArticleIDs
        if ids.isEmpty {
            ContentUnavailableView("Nothing saved yet", systemImage: "bookmark",
                                   description: Text("Tap the bookmark on any story to keep it here, without opening it."))
                .listRowSeparator(.hidden).listRowBackground(p.bg)
        } else {
            ForEach(ids.compactMap(Sample.article)) { a in
                FeedStoryCard(article: a).tag(Route.article(a.id))
                    .listRowInsets(.init(top: 14, leading: 20, bottom: 18, trailing: 20)).listRowBackground(p.bg)
            }
        }
    }

    private var items: [Item] {
        var out: [Item] = []
        let notes = feed
        guard model.feedLayout == .newsfeed else {
            for (i, n) in notes.enumerated() { out.append(.note(n, i)); if i == 2 { out.append(.suggest) } }
            return out
        }
        let arts = (Self.picks[model.homeFeed] ?? []).compactMap(Sample.article)
        if let first = arts.first { out.append(.lead(first)) }
        var k = 1
        for (i, n) in notes.enumerated() {
            out.append(.note(n, i))
            if i % 2 == 1, k < arts.count { out.append(.story(arts[k])); k += 1 }
            if i == 2 { out.append(.suggest) }
        }
        while k < arts.count { out.append(.story(arts[k])); k += 1 }
        return out
    }

    /// PWA order: N.subs for Subscriptions, N.popular for For you.
    private var feed: [Note] {
        (Sample.feeds[model.homeFeed] ?? []).compactMap(Sample.note).filter { n in
            let w = Sample.writer(n.author)
            if model.hides(n.author) { return false }
            // Automated accounts never appear in Subscriptions.
            if let o = n.repostOf.flatMap(Sample.note), model.hides(o.author) { return false }
            if model.filterHit(n.repostOf.flatMap(Sample.note) ?? n, in: model.homeFeed == .subscriptions ? .home : .publicFeeds)?.action == .hide { return false }
            if model.homeFeed == .subscriptions { return !w.bot }
            return true
        }
    }
}

/// Save a story for later without opening it: bookmark at the bottom right of a feed story, 44 pt target.
struct SaveStoryButton: View {
    let articleID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let on = model.savedArticles[articleID] != nil
        Button { model.toggleSaved(articleID) } label: {
            Image(systemName: on ? "bookmark.fill" : "bookmark").font(.title3)
                .foregroundStyle(on ? p.link : p.fg2).frame(width: 44, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(.borderless)
        .accessibilityLabel(on ? "Remove from saved" : "Save for later")
        .sensoryFeedback(.selection, trigger: on)
    }
}

/// The feed's lead story: 16:10 image, title, dek, byline with the save button.
struct FeedLeadCard: View {
    let article: Article
    @Environment(\.palette) private var p
    var body: some View {
        let w = Sample.writer(article.author)
        VStack(alignment: .leading, spacing: 12) {
            Color.clear.aspectRatio(16 / 10, contentMode: .fit)
                .overlay { AsyncImage(url: article.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed } }
                .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                .overlay(alignment: .topLeading) {
                    if article.access == .paid {
                        Label("Subscribers", systemImage: "star.fill").font(.footnote.weight(.semibold))
                            .padding(.horizontal, 10).frame(height: 28).glassEffect(in: .capsule).padding(12)
                    }
                }
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                Text(article.title).font(.reading(.title)).fontWeight(.semibold).foregroundStyle(p.fg1)
                Text(article.dek).font(.callout).foregroundStyle(p.fg2)
                HStack(spacing: 8) {
                    Avatar(writer: w, size: 24)
                    Text("\(w.name) · \(article.minutes) min read").font(.subheadline.weight(.medium)).foregroundStyle(p.fg2).lineLimit(1)
                    Spacer(minLength: 0)
                    SaveStoryButton(articleID: article.id).padding(-10)
                }
            }
            .padding(.horizontal, 4)
        }
    }
}

/// A long read between notes: the Read tab's card plus the save button.
struct FeedStoryCard: View {
    let article: Article
    @Environment(\.palette) private var p
    var body: some View {
        let w = Sample.writer(article.author)
        VStack(alignment: .leading, spacing: 8) {
            AsyncImage(url: article.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                .frame(height: 180).frame(maxWidth: .infinity).clipped()
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .accessibilityHidden(true)
            Text(article.title).font(.reading(.title2)).italic().foregroundStyle(p.fg1)
            Text(article.dek).font(.subheadline).foregroundStyle(p.fg2).lineLimit(2)
            HStack(spacing: 8) {
                Avatar(writer: w, size: 24)
                Text(w.name).font(.subheadline.weight(.medium)).foregroundStyle(p.fg2).lineLimit(1)
                if article.access == .paid { Label("Paid", systemImage: "star.fill").font(.caption).foregroundStyle(p.fg3) }
                Spacer(minLength: 0)
                SaveStoryButton(articleID: article.id).padding(-10)
            }
        }
    }
}

struct SuggestedCarousel: View {
    enum Context { case subscriptions, forYou, read, explore, casts }
    let context: Context
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var gone: Set<String> = []

    var body: some View {
        let picks = Sample.writers.values.filter { w in
            !model.following.contains(w.id) && !gone.contains(w.id) && w.id != "lina" &&
            (context == .subscriptions ? [.creator, .writer, .journalist, .org].contains(w.kind) : true)
        }.sorted { $0.name < $1.name }
        if !picks.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                Text("Suggested for you").font(.headline).foregroundStyle(p.fg1).padding(.horizontal, 20)
                ScrollView(.horizontal) {
                    LazyHStack(spacing: 12) {
                        ForEach(picks) { w in
                            VStack(spacing: 10) {
                                Avatar(writer: w, size: 64)
                                NameLine(writer: w, font: .subheadline.weight(.semibold))
                                Text(w.bio).font(.caption).foregroundStyle(p.fg3).lineLimit(2).multilineTextAlignment(.center)
                                RelationshipButton(writer: w)
                            }
                            .padding(16).frame(width: 180)
                            .background(p.raised, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                            .overlay(alignment: .topTrailing) {
                                Button("Dismiss", systemImage: "xmark") { withAnimation { _ = gone.insert(w.id) } }
                                    .labelStyle(.iconOnly).font(.caption).foregroundStyle(p.fg3).padding(10)
                            }
                        }
                    }
                    .scrollTargetLayout().padding(.horizontal, 20)
                }
                .scrollTargetBehavior(.viewAligned).scrollIndicators(.hidden)
            }
            .padding(.vertical, 16)
            .listRowInsets(.init()).listRowBackground(p.bg).listRowSeparator(.hidden)
        }
    }
}
