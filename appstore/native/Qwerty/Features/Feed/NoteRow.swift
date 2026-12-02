import SwiftUI

struct NoteRow: View {
    /// A repost row shows the original post under a "Name reposted" line.
    let row: Note
    var note: Note { row.repostOf.flatMap(Sample.note) ?? row }
    /// Where the row is shown, for filters (Home, public feeds, profiles…).
    var context: FilterContext = .home
    init(note: Note, context: FilterContext = .home) { row = note; self.context = context }
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @Environment(\.openWindow) private var openWindow
    @State private var revealed = false
    @State private var filterShown = false

    var body: some View {
        let w = Sample.writer(note.author)
        VStack(alignment: .leading, spacing: 12) {
            if row.repostOf != nil {
                Label("\(Sample.writer(row.author).name) reposted", systemImage: "arrow.2.squarepath")
                    .font(.footnote.weight(.medium)).foregroundStyle(p.fg3).padding(.leading, 26)
            }
            HStack(spacing: 14) {
                Avatar(writer: w, size: 48)
                VStack(alignment: .leading, spacing: 1) {
                    NameLine(writer: w)
                    HStack(spacing: 4) {
                        Text(w.handle).lineLimit(1)
                        Text("·")
                        Text(note.at, format: .relative(presentation: .named))
                        ReplyPolicyIcon(note: note, writer: w)
                        if note.edits > 0 { Text("· edited") }
                        if note.audience == .paid { Image(systemName: "star.fill").accessibilityLabel("Paid subscribers") }
                    }
                    .font(.subheadline).foregroundStyle(p.fg3)
                }
            }
            if !model.canSee(note) {
                Label(note.audience == .paid ? "For paid subscribers to \(w.name)." : "For people who follow \(w.name).", systemImage: note.audience == .paid ? "star.fill" : "person.2.fill")
                    .font(.subheadline).foregroundStyle(p.fg2)
                    .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                    .background(p.recessed, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            } else if let hit = model.filterHit(note, in: context), hit.action == .warn, !filterShown {
                FilterCover(hit: hit) { withAnimation(.smooth) { filterShown = true } } notAbout: { model.notAbout(hit.filter.id, note.id) }
            } else if let cw = note.cw, !revealed {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Content warning").font(.caption.weight(.semibold)).foregroundStyle(p.fg3)
                    Text(cw).foregroundStyle(p.fg1)
                    HStack(spacing: 12) {
                        Button("Show post") { withAnimation(.smooth) { revealed = true } }.buttonStyle(.glass)
                        // What the warning hides, e.g. "Text · 1 photo" (as in the PWA and the mock).
                        if !note.hiddenSummary.isEmpty { Text(note.hiddenSummary).font(.footnote).foregroundStyle(p.fg3) }
                    }
                }
                .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                .background(p.recessed, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            } else {
                NoteBody(note: blurredIfFiltered(note))
            }
            if let t = model.translations[note.id] { TranslationBox(t: t) { model.translations[note.id] = nil } }
            if model.canSee(note) { ActionRow(note: note) }
        }
        .padding(.horizontal, 20).padding(.vertical, 18)
        .contentShape(Rectangle())
        .contextMenu {
            Button("Open in new window", systemImage: "macwindow.badge.plus") { openWindow(value: Route.note(note.id)) }
            if let t = model.translations[note.id], t.text != nil { Button("Show original", systemImage: "translate") { model.translations[note.id] = nil } }
            else { Button("Translate", systemImage: "translate") { model.translate(note) } }
            if model.intelligence.isOn(\.summarize), note.text.count > 200 || !(Sample.replies[note.id] ?? []).isEmpty {
                Button("Summarize", systemImage: "sparkles") { model.sheet = .summary(note.id, conversation: false) }
                if !(Sample.replies[note.id] ?? []).isEmpty { Button("Summarize the conversation", systemImage: "bubble.left.and.bubble.right") { model.sheet = .summary(note.id, conversation: true) } }
            }
            if note.author != "lina" { Button("Filter this post", systemImage: "line.3.horizontal.decrease") { model.sheet = .filterPost(note.id) } }
            Divider()
            Button("Mute \(w.name)", systemImage: "speaker.slash") { model.muted[w.id] = .some(nil); model.showToast("Muted \(w.name).") { model.muted[w.id] = nil } }
            Button("Block \(w.name)", systemImage: "hand.raised", role: .destructive) { model.blocked.insert(w.id); model.showToast("Blocked \(w.name).") { model.blocked.remove(w.id) } }
            Button("Report", systemImage: "exclamationmark.bubble", role: .destructive) {}
        }
    }
}

/// Text, media and attachments of a note the reader can see. Shared by feed rows and threads.
struct NoteBody: View {
    let note: Note
    var font: Font = .body
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if note.emoji { Text(note.text).font(.system(size: 56)).accessibilityLabel(note.text) }
            else if !note.text.isEmpty { PostText(text: note.text, font: font) }
            if !note.media.isEmpty { MediaView(media: note.media, sensitive: note.sensitive, reason: note.sensReason) }
            if let q = note.quoteOf { QuoteCard(noteID: q) }
            if let l = note.link { LinkCardView(card: l, poster: Sample.writer(note.author)) }
            if let a = note.article.flatMap({ id in Sample.articles.first { $0.id == id } }) { ArticleAttachment(article: a) }
        }
    }
}

/// Quoted post. A quote of a CW post shows only the warning; locked and muted
/// sources collapse to a line, so nothing leaks through the quote.
struct QuoteCard: View {
    let noteID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        if let q = Sample.note(noteID) {
            let w = Sample.writer(q.author)
            Button { model.push(.note(q.id)) } label: {
                VStack(alignment: .leading, spacing: 8) {
                    if model.blocked.contains(q.author) {
                        Text("Quoted post unavailable").foregroundStyle(p.fg3)
                    } else if model.isMuted(q.author) {
                        Label("Quoted post from an account you muted", systemImage: "speaker.slash").foregroundStyle(p.fg3)
                    } else {
                        HStack(spacing: 8) { Avatar(writer: w, size: 22); NameLine(writer: w, font: .subheadline.weight(.semibold)); Text(q.at, format: .relative(presentation: .named)).foregroundStyle(p.fg3) }
                            .font(.subheadline)
                        if !model.canSee(q) {
                            Label(q.audience == .paid ? "For paid subscribers" : "For followers", systemImage: "lock.fill").foregroundStyle(p.fg2)
                        } else if let cw = q.cw {
                            Label(cw, systemImage: "exclamationmark.triangle").foregroundStyle(p.fg2)
                        } else {
                            PostText(text: q.text, font: .subheadline, lineLimit: 4)
                            if let m = q.media.first {
                                AsyncImage(url: m.poster ?? m.url) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                                    .frame(height: 120).frame(maxWidth: .infinity).clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                    .blur(radius: q.sensitive ? 24 : 0).accessibilityLabel(m.alt ?? "Attached media")
                            }
                        }
                    }
                }
                .font(.subheadline).padding(14).frame(maxWidth: .infinity, alignment: .leading)
                .background(p.recessed, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }
}

/// Link preview, the same three styles as the PWA (`linkCard`) and the mock (`linkOf`):
///  • Mastodon-style when the poster isn't on a qwerty server: wide image, title, description, DOMAIN,
///    and a "More from <author>" footer when the page's author is known.
///  • Large qwerty card (`big`): wide image, favicon + domain, title, description, a "Written by" row
///    with Follow / Following, and how many posts across the fediverse discuss it.
///  • Compact qwerty card: small square image beside the title, favicon + domain, chevron.
struct LinkCardView: View {
    let card: LinkCard
    let poster: Writer
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @Environment(\.openURL) private var openURL

    private var author: Writer? { card.creator.flatMap { Sample.writers[$0] } }
    private var site: URL { URL(string: "https://\(card.domain)") ?? URL(string: "https://qwerty.social")! }
    private var favicon: URL? { PWA.local("media/avatars/dicebear/shapes/\(card.domain).svg") }

    var body: some View {
        Group {
            if !poster.isLocal { masto } else if card.big { big } else { compact }
        }
        .background(p.raised)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay { RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(p.hairline, lineWidth: 0.5) }
    }

    private var image: some View {
        Color.clear.aspectRatio(1.91, contentMode: .fit)
            .overlay { AsyncImage(url: card.image) { $0.resizable().scaledToFill() } placeholder: { p.recessed } }
            .clipped()
            .accessibilityHidden(true)
    }
    private var copy: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(card.title).font(.body.weight(.semibold)).foregroundStyle(p.fg1).multilineTextAlignment(.leading)
            if !card.desc.isEmpty { Text(card.desc).font(.subheadline).foregroundStyle(p.fg2).multilineTextAlignment(.leading) }
        }
    }
    private var domainLine: some View {
        HStack(spacing: 6) {
            AsyncImage(url: favicon) { $0.resizable().scaledToFit() } placeholder: { Color.clear }
                .frame(width: 16, height: 16).clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
                .accessibilityHidden(true)
            Text(card.domain).font(.footnote).foregroundStyle(p.fg3).lineLimit(1)
        }
    }

    private var masto: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { openURL(site) } label: {
                VStack(alignment: .leading, spacing: 0) {
                    image
                    VStack(alignment: .leading, spacing: 4) {
                        copy
                        Text(card.domain.uppercased()).font(.caption.weight(.medium)).tracking(0.7).foregroundStyle(p.fg3).padding(.top, 4)
                    }
                    .padding(.horizontal, 14).padding(.top, 12).padding(.bottom, 14)
                }
                .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            if let a = author {
                Divider().overlay(p.hairline)
                Button { model.push(.writer(a.id)) } label: {
                    HStack(spacing: 8) {
                        Text("More from").foregroundStyle(p.fg2)
                        Avatar(writer: a, size: 22)
                        Text(a.name).fontWeight(.semibold).foregroundStyle(p.fg1).lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .font(.subheadline).padding(.horizontal, 14).frame(minHeight: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var big: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { openURL(site) } label: {
                VStack(alignment: .leading, spacing: 0) {
                    image
                    VStack(alignment: .leading, spacing: 6) { domainLine; copy }
                        .padding(.horizontal, 14).padding(.vertical, 12)
                }
                .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            if let a = author {
                let following = model.following.contains(a.id)
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 10) {
                        Button { model.push(.writer(a.id)) } label: {
                            HStack(spacing: 10) {
                                Avatar(writer: a, size: 40)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text("WRITTEN BY").font(.caption2.weight(.semibold)).tracking(0.66).foregroundStyle(p.fg3)
                                    HStack(spacing: 4) {
                                        Text(a.name).font(.callout.weight(.semibold)).foregroundStyle(p.fg1).lineLimit(1)
                                        if a.verified { Image(systemName: "checkmark.seal.fill").imageScale(.small).foregroundStyle(p.link).accessibilityLabel("Verified") }
                                    }
                                    Text(a.handle).font(.caption).foregroundStyle(p.fg3).lineLimit(1).truncationMode(.tail)
                                }
                                Spacer(minLength: 0)
                            }
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        Button { withAnimation(.smooth(duration: 0.22)) { model.toggleFollow(a) } } label: {
                            Text(following ? "Following" : "Follow").font(.subheadline.weight(.semibold))
                                .padding(.horizontal, 14).frame(minHeight: 34)
                                .foregroundStyle(following ? p.fg1 : p.onAccent)
                                .background(following ? p.raised : p.accent, in: Capsule())
                        }
                        .buttonStyle(.plain)
                        .sensoryFeedback(.selection, trigger: following)
                    }
                    if let d = card.discuss {
                        HStack(spacing: 8) {
                            HStack(spacing: -8) {
                                ForEach([4, 11, 22], id: \.self) { n in
                                    AsyncImage(url: Sample.memo(n)) { $0.resizable().scaledToFill() } placeholder: { p.raised }
                                        .frame(width: 22, height: 22).clipShape(Circle())
                                        .overlay { Circle().strokeBorder(p.recessed, lineWidth: 2) }
                                }
                            }
                            .accessibilityHidden(true)
                            Text("\(d) posts across the fediverse discuss this").font(.footnote).foregroundStyle(p.fg2)
                        }
                    }
                }
                .padding(12)
                .background(p.recessed, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .padding([.horizontal, .bottom], 10)
            }
        }
    }

    private var compact: some View {
        Button { openURL(site) } label: {
            HStack(spacing: 12) {
                AsyncImage(url: card.image) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                    .frame(width: 76, height: 76).clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 6) {
                    Text(card.title).font(.body.weight(.semibold)).foregroundStyle(p.fg1).lineLimit(2).multilineTextAlignment(.leading)
                    domainLine
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(p.fg3).accessibilityHidden(true)
            }
            .padding(10).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(card.title), \(card.domain)")
    }
}

extension Note {
    /// What a content warning hides: "Text · 1 photo", "Text · 1 video", "GIF", "Link" (PWA / mock `cwSum`).
    var hiddenSummary: String {
        var parts: [String] = []
        if !text.isEmpty { parts.append("Text") }
        let photos = media.filter { !$0.isVideo && !$0.gif }.count, videos = media.filter(\.isVideo).count
        if photos > 0 { parts.append("\(photos) \(photos == 1 ? "photo" : "photos")") }
        if videos > 0 { parts.append("\(videos) \(videos == 1 ? "video" : "videos")") }
        if media.contains(where: \.gif) { parts.append("GIF") }
        if link != nil { parts.append("Link") }
        return parts.joined(separator: " · ")
    }
}

struct ArticleAttachment: View {
    let article: Article
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let w = Sample.writer(article.author)
        Button { model.push(.article(article.id)) } label: {
            HStack(spacing: 12) {
                AsyncImage(url: article.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                    .frame(width: 76, height: 76).clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                VStack(alignment: .leading, spacing: 3) {
                    Text(article.title).font(.reading(.body)).italic().foregroundStyle(p.fg1).multilineTextAlignment(.leading)
                    Text(w.publication ?? w.name).font(.footnote).foregroundStyle(p.fg2)
                    Label("\(article.minutes) min read", systemImage: "book").font(.caption).foregroundStyle(p.fg3)
                }
                Spacer(minLength: 0)
            }
            .padding(12).background(p.recessed, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

/// Equal-width action row: Reply · Repost · Like · Bookmark · Share.
struct ActionRow: View {
    let note: Note
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let liked = model.liked.contains(note.id), saved = model.bookmarked.contains(note.id), rp = model.reposted.contains(note.id)
        HStack(spacing: 0) {
            action("Reply", "bubble.left", note.counts.replies) { model.composer = ComposerDraft(replyTo: note.id) }
            Menu {
                Button(rp ? "Undo repost" : "Repost", systemImage: "arrow.2.squarepath") { model.toggle(\.reposted, note.id) }
                Button("Quote post", systemImage: "quote.bubble") { model.composer = ComposerDraft(quote: note.id) }
            } label: {
                HStack(spacing: 5) { Image(systemName: "arrow.2.squarepath"); let n = note.counts.reposts + (rp ? 1 : 0); if n > 0 { Text(n, format: .number.notation(.compactName)).monospacedDigit() } }
                    .frame(maxWidth: .infinity, minHeight: 44).foregroundStyle(rp ? p.ok : p.fg3)
            }
            .accessibilityLabel(rp ? "Reposted" : "Repost")
            action(liked ? "Unlike" : "Like", liked ? "heart.fill" : "heart", note.counts.likes + (liked ? 1 : 0), tint: liked ? p.accent : nil) { model.toggle(\.liked, note.id) }
            action("Bookmark", saved ? "bookmark.fill" : "bookmark", nil) { model.toggle(\.bookmarked, note.id) }
            ShareLink(item: URL(string: "https://qwerty.social/notes/\(note.id)")!) {
                Image(systemName: "square.and.arrow.up").frame(maxWidth: .infinity, minHeight: 44)
            }
            .accessibilityLabel("Share")
        }
        .font(.callout).foregroundStyle(p.fg3).buttonStyle(.plain)
        .sensoryFeedback(.impact(weight: .light), trigger: liked)
    }
    private func action(_ label: String, _ icon: String, _ n: Int?, tint: Color? = nil, _ run: @escaping () -> Void) -> some View {
        Button(action: run) {
            HStack(spacing: 5) { Image(systemName: icon); if let n, n > 0 { Text(n, format: .number.notation(.compactName)).monospacedDigit() } }
                .frame(maxWidth: .infinity, minHeight: 44).foregroundStyle(tint ?? p.fg3)
        }
        .accessibilityLabel(label)
    }
}

struct TagFeedView: View {
    let tag: String
    @Environment(AppModel.self) private var model
    @State private var following = false
    var body: some View {
        List(Sample.notes.filter { $0.text.localizedCaseInsensitiveContains("#\(tag)") && model.filterHit($0, in: .publicFeeds)?.action != .hide }) { NoteRow(note: $0, context: .publicFeeds).listRowInsets(.init()) }
            .listStyle(.plain).paper()
            .navigationTitle("#\(tag)")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button(following ? "Following" : "Follow", systemImage: following ? "checkmark" : "plus") { following.toggle() }
                }
            }
    }
}

extension NoteRow {
    /// Blur media: the post shows, its photos and videos sit behind the sensitive-media cover with the filter's name.
    func blurredIfFiltered(_ n: Note) -> Note {
        guard let h = model.filterHit(n, in: context), h.action == .blur else { return n }
        var c = n; c.sensitive = true; c.sensReason = "Media hidden by your filter “\(h.filter.title)”"; return c
    }
}

/// Warn: covers the post and says which filter matched. One tap shows it; topic filters also offer "Not about <topic>".
struct FilterCover: View {
    let hit: FilterHit
    var show: () -> Void
    var notAbout: (() -> Void)?
    @Environment(\.palette) private var p
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: hit.filter.isTopic ? "sparkles" : "line.3.horizontal.decrease").font(.title3).foregroundStyle(p.fg1)
            Text("Filtered: \(hit.filter.title)").font(.headline).foregroundStyle(p.fg1)
            Text(hit.label).font(.subheadline).foregroundStyle(p.fg2).multilineTextAlignment(.center)
            HStack(spacing: 12) {
                Button("Show post", action: show).buttonStyle(.glass)
                if hit.filter.isTopic, let notAbout {
                    Button("Not about \(hit.filter.topic ?? hit.filter.title)", action: notAbout)
                        .buttonStyle(.plain).font(.subheadline.weight(.semibold)).foregroundStyle(p.fg2).frame(minHeight: 44)
                }
            }
            .padding(.top, 4)
        }
        .padding(16).frame(maxWidth: .infinity)
        .background(p.recessed, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
}
