import SwiftUI

/// Profiles for every account type, ported from `writerPage` in AniF7v4:
/// creators (Overview · Posts · Notes · Chats · Shop), professional accounts
/// (Overview · Posts · Notes · Collections · About · Shop), organisations
/// (Overview · About · Posts · People) and everyone else (Posts/Notes · About).
/// Tabs with no data (Chats, Shop, Collections) are dropped, as in the PWA.
struct ProfileView: View {
    let writerID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var tab: ProfileTab?

    var body: some View {
        let w = Sample.writer(writerID), info = Sample.creators[writerID]
        let tabs = ProfileTab.tabs(for: w, info: info, me: writerID == "lina")
        let current = tab.flatMap { tabs.contains($0) ? $0 : nil } ?? tabs[0]
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ProfileHeader(writer: w, info: info, me: writerID == "lina", banner: Sample.banner(writerID)) { tab = .overview }
                let tags = Sample.featuredTags(for: writerID)
                if !tags.isEmpty { FeaturedTagsRow(tags: tags, editable: writerID == "lina") }
                CapsuleTabs(tabs: tabs, selection: Binding(get: { current }, set: { tab = $0 }))
                    .padding(.bottom, 8)
                if writerID == "lina" { MyProfileBody(tab: current) } else { ProfileTabBody(writer: w, info: info, tab: current) }
            }
            .padding(.bottom, 40)
        }
        .paper()
        .navigationTitle(w.name).navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if writerID != "lina" {
                ToolbarItem(placement: .primaryAction) {
                    Menu("More", systemImage: "ellipsis") {
                        Button("A note", systemImage: "square.and.pencil") { model.composer = .init(text: w.handle + " ") }
                        Button("Copy link", systemImage: "link") {}
                        Button("Add to a collection", systemImage: "square.stack") {}
                        Divider()
                        Button("Mute", systemImage: "speaker.slash") {}
                        Button("Block", systemImage: "hand.raised", role: .destructive) {}
                        Button("Report", systemImage: "exclamationmark.bubble", role: .destructive) {}
                    }
                }
            }
        }
        .navigationDestination(for: Route.self) { $0.destination }
    }
}

enum ProfileTab: String, Identifiable, Hashable {
    case overview = "Overview", posts = "Posts", notes = "Notes", chats = "Chats", collections = "Collections", about = "About", shop = "Shop", people = "People"
    case bookmarks = "Bookmarks", communities = "Communities"
    var id: String { rawValue }

    static func tabs(for w: Writer, info: CreatorInfo?, me: Bool) -> [ProfileTab] {
        if me { return [.posts, .bookmarks, .communities, .collections] }
        guard let c = info else { return w.kind == .person || w.bot ? [.notes, .about] : [.posts, .notes, .about] }
        let all: [ProfileTab] = c.isOrg ? [.overview, .about, .posts, .people]
            : c.isPro ? [.overview, .posts, .notes, .collections, .about, .shop]
            : [.overview, .posts, .notes, .chats, .shop]
        return all.filter {
            switch $0 {
            case .chats: !c.chats.isEmpty
            case .shop: !c.shop.isEmpty
            case .collections: !c.collections.isEmpty
            default: true
            }
        }
    }
}

// MARK: Header

/// The banner photo behind the profile header (avatar, name, handle, bio), sharp, fading into the page so the text stays
/// readable. Same stops as the PWA and the native mock.
private struct ProfileBackdrop: View {
    let url: URL
    @Environment(\.palette) private var p
    var body: some View {
        p.recessed
            .overlay { AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { Color.clear } }
            .overlay {
                LinearGradient(stops: [.init(color: .black.opacity(0.08), location: 0), .init(color: .clear, location: 0.22),
                                       .init(color: p.bg.opacity(0.12), location: 0.38), .init(color: p.bg.opacity(0.62), location: 0.56),
                                       .init(color: p.bg.opacity(0.84), location: 0.74), .init(color: p.bg, location: 1)],
                               startPoint: .top, endPoint: .bottom)
            }
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32, style: .continuous))
            .allowsHitTesting(false).accessibilityHidden(true)
    }
}

private struct ProfileHeader: View {
    let writer: Writer, info: CreatorInfo?, me: Bool
    var banner: URL? = nil
    var seeTiers: () -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var bioOpen = false
    var body: some View {
        VStack(spacing: 0) {
          VStack(spacing: 0) {
            Avatar(writer: writer, size: 120)
                .shadow(color: .black.opacity(0.2), radius: 12, y: 10)
            NameLine(writer: writer, font: .system(size: 30, weight: .bold))
                .padding(.top, 18).padding(.bottom, 2)
            if let pub = info?.orgType ?? writer.publication {
                Text(pub).font(.custom("Newsreader", size: 19).italic()).foregroundStyle(p.fg2)
            }
            Text(writer.handle).font(.footnote.monospaced().weight(banner == nil ? .regular : .medium))
                .foregroundStyle(banner == nil ? p.fg3 : p.fg1.opacity(0.8)).padding(.top, 4)
            if let role = info?.role, let org = info?.org {
                NavigationLink(value: Route.writer(org)) {
                    HStack(spacing: 6) {
                        Image(systemName: "building.2")
                        Text(role) + Text(" · ") + Text(Sample.writer(org).name).foregroundStyle(p.fg1).fontWeight(.semibold)
                        Image(systemName: "chevron.right").imageScale(.small)
                    }
                    .font(.footnote.weight(.medium)).foregroundStyle(p.fg2)
                    .padding(.horizontal, 12).frame(height: 30).background(p.recessed, in: Capsule())
                }
                .buttonStyle(.plain).padding(.top, 12)
            }
            if let subs = info?.subscribers, !me {
                (Text(subs).fontWeight(.semibold).foregroundStyle(p.fg1) + Text(" subscribers"))
                    .font(.subheadline).foregroundStyle(p.fg2).monospacedDigit().padding(.top, 10)
            }
            Text(writer.bio).foregroundStyle(p.fg1).multilineTextAlignment(.center)
                .lineLimit(bioOpen || info == nil ? nil : 2).padding(.top, 12).frame(maxWidth: 520)
                .onTapGesture { withAnimation(.smooth(duration: 0.22)) { bioOpen.toggle() } }
          }
          .frame(maxWidth: .infinity)
          .background {   // out to the screen edges and up to the nav bar; ends 14pt under the bio
              if let banner { ProfileBackdrop(url: banner).padding(.horizontal, -24).padding(.top, -16).padding(.bottom, -14) }
          }
            HStack(spacing: 10) {
                if me {
                    Button("Edit profile") {}.buttonStyle(.bordered)
                    Button("New post") { model.composer = .init() }.buttonStyle(.borderedProminent)
                } else {
                    RelationshipButton(writer: writer)
                    if info?.price != nil {
                        Button("See tiers", action: seeTiers)
                            .font(.subheadline.weight(.semibold)).foregroundStyle(p.fg1)
                            .padding(.horizontal, 18).frame(minHeight: 36).background(p.recessed, in: Capsule())
                            .buttonStyle(.plain)
                    }
                }
            }
            .buttonBorderShape(.capsule).tint(p.accent)
            .padding(.top, 18)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 24).padding(.top, 16).padding(.bottom, 18)
    }
}

/// Capsule tab track (iOS segmented look) that scrolls when there are more than four tabs.
struct CapsuleTabs<T: Identifiable & Hashable & RawRepresentable>: View where T.RawValue == String {
    let tabs: [T]
    @Binding var selection: T
    @Environment(\.palette) private var p
    @Namespace private var ns
    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 2) {
                ForEach(tabs) { t in
                    Button { withAnimation(.smooth(duration: 0.22)) { selection = t } } label: {
                        Text(t.rawValue).font(.subheadline.weight(selection == t ? .semibold : .medium))
                            .foregroundStyle(selection == t ? p.fg1 : p.fg2)
                            .padding(.horizontal, 14).frame(minHeight: 32).frame(maxWidth: tabs.count <= 4 ? .infinity : nil)
                            .background { if selection == t { Capsule().fill(p.look == .light ? .white : p.raised).shadow(color: .black.opacity(0.12), radius: 1.5, y: 1).matchedGeometryEffect(id: "seg", in: ns) } }
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selection == t ? .isSelected : [])
                }
            }
            .padding(3).background(p.recessed, in: Capsule())
            .padding(.horizontal, 16)
        }
        .scrollIndicators(.hidden)
        .sensoryFeedback(.selection, trigger: selection)
    }
}

// MARK: Tab content

private struct ProfileTabBody: View {
    let writer: Writer, info: CreatorInfo?, tab: ProfileTab
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p

    private var paid: Bool { model.paidSubs.contains(writer.id) }
    private var posts: [Article] {
        let staff = Set(info?.staff.map(\.id) ?? [])
        return Sample.articles.filter { (info?.isOrg == true ? staff.contains($0.author) : $0.author == writer.id) && !$0.guide }
    }

    var body: some View {
        switch tab {
        case .notes:
            let notes = Sample.notes.filter { $0.author == writer.id }
            if notes.isEmpty { Empty(text: "No notes yet.") } else { ForEach(notes.filter { model.filterHit($0, in: .account)?.action != .hide }) { NoteRow(note: $0, context: .account) } }
        case .posts:
            if posts.isEmpty { Empty(text: "No posts yet.") } else { ArticleList(articles: posts, showAuthor: info?.isOrg == true) }
        case .overview: overview
        case .chats: chats
        case .collections: collections
        case .shop: shop
        case .people: people
        case .about: about
        }
    }

    @ViewBuilder private var overview: some View {
        if let c = info {
            if let show = c.podcast {
                let eps = Sample.episodes.filter { $0.show == show }
                SectionHead(title: "Latest episode")
                if let e = eps.first { EpisodeCard(episode: e).padding(.horizontal, 16) }
                if eps.count > 1 {
                    SectionHead(title: "Recent episodes", meta: "\(eps.count) episodes")
                    ForEach(eps.dropFirst()) { EpisodeCard(episode: $0).padding(.horizontal, 16) }
                }
            }
            if let id = c.lead, let a = Sample.article(id) {
                SectionHead(title: "Top story")
                NavigationLink(value: Route.article(id)) { LeadCard(article: a) }.buttonStyle(.plain).padding(.horizontal, 16)
            }
            if !c.start.isEmpty {
                SectionHead(title: "Start here", meta: "\(c.start.count) guides")
                Rail { ForEach(c.start.compactMap(Sample.article)) { g in
                    NavigationLink(value: Route.article(g.id)) {
                        RailCard(image: g.hero, title: g.title, subtitle: "\(writer.name) · \(g.date)") {
                            GlassPill(symbol: "signpost.right.fill", text: "Guide · \(g.minutes) min", light: true).padding(10)
                        }
                    }.buttonStyle(.plain)
                } }
            }
            tiers(c)
            if !c.media.isEmpty {
                SectionHead(title: "Watch and listen", meta: "\(c.media.count) posts")
                Rail { ForEach(c.media, id: \.title) { m in
                    Button {} label: {
                        RailCard(image: m.image, title: m.title, subtitle: m.source) {
                            HStack(alignment: .bottom) {
                                GlassPill(symbol: m.paid && !paid ? "lock.fill" : m.symbol, text: m.kind.rawValue + (m.meta.isEmpty || m.kind == .photos ? "" : " · \(m.meta)"), light: false)
                                Spacer()
                                if m.playable { Image(systemName: "play.fill").font(.subheadline).foregroundStyle(.black).frame(width: 40, height: 40).background(.white, in: Circle()).shadow(color: .black.opacity(0.25), radius: 7, y: 4) }
                            }
                            .padding(10).frame(maxHeight: .infinity, alignment: .bottom)
                        }
                    }.buttonStyle(.plain)
                } }
            }
            let rest = posts.filter { $0.id != c.lead }.prefix(3)
            if !rest.isEmpty {
                SectionHead(title: "Recent posts")
                ArticleList(articles: Array(rest), showAuthor: c.isOrg)
            }
        }
    }

    @ViewBuilder private func tiers(_ c: CreatorInfo) -> some View {
        let subscribed = model.following.contains(writer.id)
        SectionHead(title: "Who can see what")
        Card {
            TierRow(symbol: "person.fill", tint: Tone.sage, title: "Following · free", detail: c.free ?? "Public posts, notes and open chats.", you: subscribed && !paid)
            if let price = c.price {
                Divider().padding(.leading, 72)
                TierRow(symbol: "star.fill", tint: Tone.spine, title: "Paid · $\(price)/mo", detail: c.perks.joined(separator: ". ") + ".", you: paid)
                Divider().padding(.leading, 72)
                TierRow(symbol: "crown.fill", tint: Tone.orange, title: "Patron · $\(price * 2)/mo", detail: "Everything in paid. " + c.patron.joined(separator: ". ") + ".", you: false)
                Divider().padding(.leading, 72)
                TierRow(symbol: "bookmark.fill", tint: p.link, title: "Yours to keep", detail: "Subscribe while a post goes out and it stays yours, even if you cancel.", you: false)
            }
        }
        if c.price != nil {
            Button("Compare tiers") {}
                .font(.subheadline.weight(.semibold)).foregroundStyle(p.link)
                .padding(.horizontal, 18).frame(minHeight: 36).background(p.accent.opacity(0.14), in: Capsule())
                .buttonStyle(.plain).frame(maxWidth: .infinity).padding(.top, 14)
        }
    }

    @ViewBuilder private var chats: some View {
        if let c = info {
            VStack(alignment: .leading, spacing: 4) {
                Text("Chats live right here in qwerty. No extra app, no extra login.").foregroundStyle(p.fg2)
                if let guide = c.start.first {
                    NavigationLink(value: Route.article(guide)) { Text("How the rooms work →").fontWeight(.medium).foregroundStyle(p.link) }.buttonStyle(.plain)
                }
            }
            .font(.subheadline).padding(.horizontal, 20).padding(.top, 12)
            Card {
                ForEach(Array(c.chats.enumerated()), id: \.element.id) { i, r in
                    if i > 0 { Divider().padding(.leading, 76) }
                    let locked = r.paid && !paid
                    HStack(spacing: 12) {
                        ToneCircle(symbol: r.symbol, tint: tone(r.tint), size: 48)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(r.name).font(.body.weight(.semibold)).foregroundStyle(p.fg1)
                            Text(r.detail).font(.subheadline).foregroundStyle(p.fg2).lineLimit(2)
                            Text([r.members + " members", r.paid ? "Subscribers" : "Everyone", r.readOnly ? "Read-only" : nil, r.tag].compactMap { $0 }.joined(separator: " · "))
                                .font(.footnote).foregroundStyle(p.fg3)
                        }
                        Spacer(minLength: 0)
                        if locked { Image(systemName: "lock.fill").foregroundStyle(p.fg3).accessibilityLabel("Subscribers only") }
                        else if r.unread > 0 { Text("\(r.unread)").font(.caption.weight(.bold)).foregroundStyle(p.onAccent).padding(.horizontal, 7).frame(minWidth: 22, minHeight: 22).background(p.accent, in: Capsule()) }
                    }
                    .padding(.horizontal, 16).padding(.vertical, 12)
                }
            }
        }
    }

    @ViewBuilder private var collections: some View {
        ForEach(info?.collections ?? []) { col in
            VStack(alignment: .leading, spacing: 0) {
                AsyncImage(url: col.image) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                    .frame(maxWidth: .infinity).aspectRatio(21 / 9, contentMode: .fit).clipped()
                VStack(alignment: .leading, spacing: 4) {
                    Label("Collection · \(col.articleIDs.count) \(col.articleIDs.count == 1 ? "story" : "stories")", systemImage: "square.stack")
                        .font(.footnote.weight(.semibold)).foregroundStyle(p.fg3)
                    Text(col.title).font(.title3.bold()).foregroundStyle(p.fg1)
                    Text(col.detail).font(.subheadline).foregroundStyle(p.fg2)
                }
                .padding(16)
                ForEach(col.articleIDs.compactMap(Sample.article)) { a in
                    Divider()
                    NavigationLink(value: Route.article(a.id)) { ArticleLine(article: a, showAuthor: true, thumb: 56) }.buttonStyle(.plain)
                }
            }
            .background(p.raised, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
            .padding(.horizontal, 16).padding(.vertical, 8)
        }
    }

    @ViewBuilder private var shop: some View {
        Label(paid ? "Your 15% subscriber discount is applied." : "Paid subscribers save 15% on everything.", systemImage: "tag.fill")
            .font(.subheadline).foregroundStyle(p.fg2).padding(.horizontal, 16).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background(p.recessed, in: Capsule()).padding(.horizontal, 16).padding(.top, 8)
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], spacing: 20) {
            ForEach(info?.shop ?? []) { item in
                VStack(alignment: .leading, spacing: 8) {
                    AsyncImage(url: item.image) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                        .aspectRatio(1, contentMode: .fit).clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                        .overlay(alignment: .topLeading) { if let t = item.tag { GlassPill(text: t, light: true).padding(8) } }
                    Text(item.name).font(.subheadline.weight(.semibold)).foregroundStyle(p.fg1)
                    Text(item.price).font(.subheadline).foregroundStyle(p.fg2).monospacedDigit()
                }
            }
        }
        .padding(16)
    }

    @ViewBuilder private var people: some View {
        if let c = info {
            Text("\(c.staff.count) people work at \(writer.name). Every account lives on ") + Text(c.server ?? "").font(.footnote.monospaced()).foregroundStyle(p.fg1) + Text(", run by the newsroom.")
                .font(.subheadline).foregroundStyle(p.fg2).padding(.horizontal, 20).padding(.top, 14)
            Card {
                ForEach(Array(c.staff.enumerated()), id: \.offset) { i, s in
                    if i > 0 { Divider().padding(.leading, 76) }
                    let w = Sample.writer(s.id)
                    HStack(spacing: 12) {
                        NavigationLink(value: Route.writer(w.id)) {
                            HStack(spacing: 12) {
                                Avatar(writer: w, size: 48)
                                VStack(alignment: .leading, spacing: 1) {
                                    NameLine(writer: w, font: .body.weight(.semibold))
                                    Text(s.role).font(.subheadline).foregroundStyle(p.fg2)
                                    Text(w.handle).font(.caption.monospaced()).foregroundStyle(p.fg3).lineLimit(1)
                                }
                            }
                        }
                        .buttonStyle(.plain)
                        Spacer(minLength: 0)
                        RelationshipButton(writer: w)
                    }
                    .padding(.horizontal, 16).padding(.vertical, 12)
                }
            }
        }
    }

    @ViewBuilder private var about: some View {
        let c = info
        if c?.isOrg == true { Intro("An organisation account. \(writer.name) runs its own qwerty. server, and its reporters post from their own professional accounts.") }
        if let org = c?.org { Intro("A professional account. \(writer.name.split(separator: " ")[0]) writes for \(Sample.writer(org).name), which runs its own qwerty. server.") }
        Card {
            let rows = aboutRows
            ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
                if i > 0 { Divider().padding(.leading, 48) }
                AboutRow(symbol: r.0, label: r.1, value: r.2, mono: r.3, route: r.4)
            }
        }
        if c != nil { SubscriptionCard(writer: writer, info: c!) }
    }

    private var aboutRows: [(String, String, String, Bool, Route?)] {
        var rows: [(String, String, String, Bool, Route?)] = []
        if let c = info, c.isOrg {
            rows = [("building.2", "Type", c.orgType ?? ""), ("calendar", "Founded", c.founded ?? ""), ("person.3", "Staff", "\(c.staff.count) people")].map { ($0.0, $0.1, $0.2, false, nil) }
            rows.append(("server.rack", "Server", c.server ?? "", true, nil))
            rows.append(("globe", "Website", c.site ?? "", false, nil))
            rows.append(("scalemass", "Standards", "Corrections and ethics", false, nil))
        } else if let c = info, let org = c.org {
            rows = [("book", "Publication", writer.publication ?? Sample.writer(org).name, false, nil), ("building.2", "Organisation", Sample.writer(org).name, false, .writer(org)),
                    ("server.rack", "Server", c.server ?? "", true, nil), ("scalemass", "Standards", "Corrections and ethics", false, nil)]
        } else if let pub = writer.publication, info != nil {
            rows = [("book", "Publication", pub, false, nil)]
        } else {
            rows = [("calendar", "Joined", writer.since ?? "March 2025", false, nil)]
        }
        if writer.magazine {
            let by = writer.curator.map { Sample.writer($0).name } ?? writer.curatorHandle
            rows.append(("books.vertical", "Flipboard magazine", by.map { "Curated by \($0)" } ?? "Curated on Flipboard", false, writer.curator.map { Route.writer($0) }))
        }
        let shelf = Sample.writers.values.filter { $0.curator == writer.id }.sorted { $0.name < $1.name }
        if !shelf.isEmpty { rows.append(("books.vertical", "Magazines", shelf.map(\.name).joined(separator: ", "), false, nil)) }
        rows.append(("at", "Fediverse", writer.handle, true, nil))
        if writer.bot { rows.append(("gearshape.2", "Automated", "Run by the data desk", false, nil)) }
        return rows
    }

    private func tone(_ t: ChatRoom.Tint) -> Color {
        switch t { case .sage: Tone.sage; case .spine: Tone.spine; case .orange: Tone.orange; case .link: p.link }
    }
}

// MARK: Your own profile

/// Lina's tabs: Posts (pinned first) · Bookmarks (private) · Communities · Collections.
private struct MyProfileBody: View {
    let tab: ProfileTab
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        switch tab {
        case .bookmarks:
            Intro("Only you can see your bookmarks.")
            // Stories you saved from the Newsfeed (newest first), then the demo bookmarks.
            let stories = (model.savedArticleIDs + Sample.bookmarkedArticles.filter { model.savedArticles[$0] == nil }).compactMap(Sample.article)
            SectionHead(title: "Stories", meta: "\(stories.count)")
            ArticleList(articles: stories, showAuthor: true)
            let notes = Sample.notes.filter { Sample.bookmarkedNotes.contains($0.id) || (model.bookmarked.contains($0.id) && $0.author != "lina") }
            SectionHead(title: "Notes", meta: "\(notes.count)")
            ForEach(notes) { NoteRow(note: $0) }
        case .communities:
            ContentUnavailableView("Communities", systemImage: "person.3", description: Text("Communities are on the way: small groups of readers and writers, federated with the rest of the fediverse."))
                .padding(.vertical, 60)
        case .collections:
            Intro("Accounts you feature. People you add are asked first and can remove themselves.")
            VStack(spacing: 12) {
                ForEach(Sample.accountCollections.filter { $0.owner == "lina" }) { CollectionCard(collection: $0) }
                Button {} label: {
                    HStack(spacing: 14) {
                        Image(systemName: "plus").font(.title2)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("New collection").font(.callout.weight(.semibold))
                            Text("Feature up to 25 accounts").font(.footnote).foregroundStyle(p.fg3)
                        }
                        Spacer()
                    }
                    .foregroundStyle(p.fg1).padding(16)
                    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(p.hairline, lineWidth: 1.5))
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 16).padding(.top, 4)
        default:
            let pinned = Sample.pinnedNote.flatMap { id in Sample.notes.first { $0.id == id } }
            if let pinned {
                Label("Pinned", systemImage: "pin.fill").font(.footnote.weight(.semibold)).foregroundStyle(p.fg3)
                    .padding(.leading, 76).padding(.top, 14).padding(.bottom, -10)
                NoteRow(note: pinned)
            }
            ForEach(Sample.notes.filter { $0.author == "lina" && $0.id != pinned?.id }) { NoteRow(note: $0) }
        }
    }
}

/// Featured hashtags (Mastodon featured_tags), styled like the PWA's "Your hashtags" link chips.
struct FeaturedTagsRow: View {
    let tags: [FeaturedTag]
    var editable = false
    @Environment(\.palette) private var p
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Featured hashtags").font(.headline).foregroundStyle(p.fg1)
                Spacer()
                if editable { Button("Edit") {}.foregroundStyle(p.link) }
            }
            .padding(.horizontal, 20)
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(tags) { t in
                        NavigationLink(value: Route.tag(t.name)) {
                            VStack(alignment: .leading, spacing: 3) {
                                Text("#" + t.name).font(.subheadline.weight(.medium)).foregroundStyle(p.link).underline(color: p.link.opacity(0.4))
                                Text("\(t.posts) posts · \(t.lastUsed)").font(.caption).foregroundStyle(p.fg3).monospacedDigit()
                            }
                            .padding(.horizontal, 16).padding(.vertical, 9)
                            .background(p.link.opacity(0.1), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 20)
            }
            .scrollIndicators(.hidden)
        }
        .padding(.bottom, 18)
    }
}

private struct CollectionCard: View {
    let collection: AccountCollection
    @Environment(\.palette) private var p
    var body: some View {
        let shown = collection.items.filter { $0.state != .rejected && $0.state != .revoked }.map(\.account)
        let waiting = collection.items.filter { $0.state == .pending }.count
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: -8) { ForEach(shown.prefix(4), id: \.self) { Avatar(writer: Sample.writer($0), size: 32).overlay(Circle().stroke(p.raised, lineWidth: 2)) } }
            Text(collection.name).font(.headline).foregroundStyle(p.fg1)
            Text(collection.detail).font(.subheadline).foregroundStyle(p.fg2)
            HStack(spacing: 4) {
                if !collection.discoverable { Image(systemName: "lock.fill").imageScale(.small).accessibilityLabel("Not on your profile") }
                Text(["\(shown.count) accounts", collection.tag.map { "#" + $0 }, waiting > 0 ? "\(waiting) waiting" : nil, collection.discoverable ? nil : "Not on your profile"].compactMap { $0 }.joined(separator: " · "))
            }
            .font(.footnote).foregroundStyle(p.fg3).monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(16)
        .background(p.raised, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
}

// MARK: Building blocks

enum Tone {
    static let sage = Color(hex: "#56705B"), spine = Color(hex: "#7D2A2A"), orange = Color(hex: "#FF9500")
}

private struct SectionHead: View {
    let title: String
    var meta: String = ""
    @Environment(\.palette) private var p
    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title).font(.title2.bold()).foregroundStyle(p.fg1)
            Spacer()
            Text(meta).font(.subheadline).foregroundStyle(p.fg3)
        }
        .padding(.horizontal, 20).padding(.top, 26).padding(.bottom, 12)
        .accessibilityAddTraits(.isHeader)
    }
}

private struct Intro: View {
    let text: String
    init(_ t: String) { text = t }
    @Environment(\.palette) private var p
    var body: some View { Text(text).font(.subheadline).foregroundStyle(p.fg2).padding(.horizontal, 20).padding(.top, 14) }
}

private struct Empty: View {
    let text: String
    var body: some View { ContentUnavailableView(text, systemImage: "text.alignleft").padding(.vertical, 80) }
}

/// Inset grouped card, as in the PWA's `list-strong inset` blocks.
private struct Card<Content: View>: View {
    @ViewBuilder var content: Content
    @Environment(\.palette) private var p
    var body: some View {
        VStack(spacing: 0) { content }
            .background(p.raised, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
            .padding(.horizontal, 16).padding(.vertical, 4)
    }
}

private struct ToneCircle: View {
    let symbol: String, tint: Color
    var size: CGFloat = 44
    @Environment(\.palette) private var p
    var body: some View {
        Image(systemName: symbol).font(.system(size: size * 0.42)).foregroundStyle(tint.mix(with: p.fg1, by: 0.38))
            .frame(width: size, height: size).background(tint.opacity(0.16), in: Circle())
    }
}

private struct TierRow: View {
    let symbol: String, tint: Color, title: String, detail: String, you: Bool
    @Environment(\.palette) private var p
    var body: some View {
        HStack(spacing: 12) {
            ToneCircle(symbol: symbol, tint: tint)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.body.weight(.semibold)).foregroundStyle(p.fg1)
                Text(detail).font(.subheadline).foregroundStyle(p.fg2)
            }
            Spacer(minLength: 0)
            if you { Text("You").font(.caption.weight(.semibold)).foregroundStyle(p.fg2).padding(.horizontal, 10).frame(height: 24).background(p.recessed, in: Capsule()) }
        }
        .padding(.horizontal, 16).padding(.vertical, 12)
    }
}

private struct AboutRow: View {
    let symbol: String, label: String, value: String, mono: Bool, route: Route?
    @Environment(\.palette) private var p
    var body: some View {
        let row = HStack(spacing: 12) {
            Image(systemName: symbol).foregroundStyle(p.fg3).frame(width: 20)
            Text(label).foregroundStyle(p.fg2)
            Spacer()
            Text(value).font(mono ? .footnote.monospaced().weight(.medium) : .body.weight(.semibold)).foregroundStyle(route == nil ? p.fg1 : p.link).lineLimit(1)
            if route != nil { Image(systemName: "chevron.right").font(.footnote).foregroundStyle(p.fg3) }
        }
        .padding(.horizontal, 16).frame(minHeight: 52)
        if let route { NavigationLink(value: route) { row }.buttonStyle(.plain) } else { row }
    }
}

private struct SubscriptionCard: View {
    let writer: Writer, info: CreatorInfo
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let on = model.following.contains(writer.id), paid = model.paidSubs.contains(writer.id)
        Card {
            HStack(spacing: 12) {
                ToneCircle(symbol: paid ? "star.fill" : on ? "person.fill" : "envelope.fill", tint: paid ? Tone.spine : on ? Tone.sage : p.fg3)
                VStack(alignment: .leading, spacing: 2) {
                    Text(paid ? "Paid subscriber" : on ? "Free subscriber" : "Not subscribed").font(.body.weight(.semibold)).foregroundStyle(p.fg1)
                    Text(on ? "Since March 2025" + (paid ? " · $\(info.price ?? 0) a month" : "") : info.price.map { "Free, or $\($0) a month for everything." } ?? "Every post is free.")
                        .font(.subheadline).foregroundStyle(p.fg2)
                }
                Spacer(minLength: 0)
                if on { Button("Manage") {}.buttonStyle(.bordered).buttonBorderShape(.capsule) }
                else { RelationshipButton(writer: writer) }
            }
            .padding(16)
        }
        .padding(.top, 8)
    }
}

private struct Rail<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        ScrollView(.horizontal) { LazyHStack(spacing: 14) { content }.scrollTargetLayout().padding(.horizontal, 20) }
            .scrollTargetBehavior(.viewAligned).scrollIndicators(.hidden)
    }
}

private struct RailCard<Overlay: View>: View {
    let image: URL?, title: String, subtitle: String
    @ViewBuilder var overlay: Overlay
    @Environment(\.palette) private var p
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            AsyncImage(url: image) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                .frame(width: 252, height: 189).clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                .overlay(alignment: .topLeading) { overlay }
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.callout.weight(.semibold)).foregroundStyle(p.fg1).lineLimit(2)
                Text(subtitle).font(.footnote).foregroundStyle(p.fg3)
            }
        }
        .frame(width: 252, alignment: .leading)
    }
}

/// Light glass on photos (guides, shop tags), dark glass for media kinds.
private struct GlassPill: View {
    var symbol: String?
    let text: String
    var light: Bool
    var body: some View {
        HStack(spacing: 6) { if let symbol { Image(systemName: symbol) }; Text(text) }
            .font(.footnote.weight(.semibold)).foregroundStyle(light ? Color(hex: "#14141A") : .white)
            .padding(.horizontal, 10).frame(height: 28)
            .background(light ? AnyShapeStyle(.regularMaterial) : AnyShapeStyle(Color.black.opacity(0.55)), in: Capsule())
            .environment(\.colorScheme, light ? .light : .dark)
    }
}

private struct LeadCard: View {
    let article: Article
    @Environment(\.palette) private var p
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            AsyncImage(url: article.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                .frame(maxWidth: .infinity).aspectRatio(16 / 10, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                .overlay(alignment: .topLeading) { if article.access == .paid { GlassPill(symbol: "star.fill", text: "Subscribers", light: true).padding(12) } }
            VStack(alignment: .leading, spacing: 4) {
                Text(article.title).font(.custom("Newsreader", size: 24).weight(.semibold)).foregroundStyle(p.fg1)
                Text(article.dek).font(.subheadline).foregroundStyle(p.fg2)
                Text("\(Sample.writer(article.author).name) · \(article.minutes) min · \(article.date)").font(.subheadline).foregroundStyle(p.fg3)
            }
            .padding(.horizontal, 4)
        }
    }
}

private struct ArticleList: View {
    let articles: [Article]
    var showAuthor = false
    var body: some View {
        Card {
            ForEach(Array(articles.enumerated()), id: \.element.id) { i, a in
                if i > 0 { Divider().padding(.leading, 16) }
                NavigationLink(value: Route.article(a.id)) { ArticleLine(article: a, showAuthor: showAuthor) }.buttonStyle(.plain)
            }
        }
    }
}

private struct ArticleLine: View {
    let article: Article
    var showAuthor = false
    var thumb: CGFloat = 72
    @Environment(\.palette) private var p
    var body: some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 3) {
                Text(article.title).font(.custom("Newsreader", size: 17).weight(.semibold)).foregroundStyle(p.fg1)
                if thumb > 60 { Text(article.dek).font(.subheadline).foregroundStyle(p.fg2).lineLimit(2) }
                HStack(spacing: 5) {
                    if article.access == .paid { Image(systemName: "star.fill").imageScale(.small).accessibilityLabel("Subscribers") }
                    Text((showAuthor ? Sample.writer(article.author).name + " · " : "") + "\(article.minutes) min · \(article.date)")
                }
                .font(.footnote).foregroundStyle(p.fg3)
            }
            Spacer(minLength: 0)
            AsyncImage(url: article.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                .frame(width: thumb, height: thumb).clipShape(RoundedRectangle(cornerRadius: thumb * 0.2, style: .continuous))
        }
        .padding(.horizontal, 16).padding(.vertical, 14)
        .contentShape(Rectangle())
    }
}
