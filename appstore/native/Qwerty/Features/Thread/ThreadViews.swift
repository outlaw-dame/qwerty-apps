import SwiftUI

// Threads, after Phanpy: one connected chain for the post and the author's follow-ups
// (Thread 1/2 badges), avatars joined by a line, busy branches folded into a pill showing
// who replied, "Replying to @x" once indentation stops, private mentions tinted.
// Three layouts share these parts; ThreadStyle picks one.

extension Palette {
    var rail: Color { look == .light ? Color(hex: "#DDD3C4") : .white.opacity(0.16) }
    var privateTint: Color { link.opacity(look == .light ? 0.07 : 0.12) }
    /// 3c: a quiet amber wash on cards whose conversation the author started.
    var authorCard: Color { Color(hex: "#B07A2E").opacity(look == .light ? 0.08 : 0.14).mix(over: bg) }
}

struct NoteDetailView: View {
    let noteID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var sort: ReplySort = .oldest

    var body: some View {
        let th = Sample.thread(noteID)
        Group {
            switch model.threadStyle {
            case .outline: OutlineThread(thread: th, sort: $sort)
            case .cards: CardsThread(thread: th, sort: $sort)
            case .footnote: FootnoteThread(thread: th, sort: $sort)
            }
        }
        .navigationTitle("Post.")
        .navigationBarTitleDisplayMode(.inline)
        .safeAreaInset(edge: .bottom) {
            ReplyComposerBar(prompt: model.threadStyle == .footnote ? "Reply to \(Sample.writer(th.author).name.split(separator: " ").first ?? "")…" : "Reply to the thread…",
                             serif: model.threadStyle == .footnote) { model.composer = ComposerDraft(replyTo: noteID) }
        }
    }
}

// MARK: Layouts

struct OutlineThread: View {
    let thread: NoteThread
    @Binding var sort: ReplySort
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ChainView(notes: thread.chain)
                if let last = thread.chain.last { ActionRow(note: last).padding(.horizontal, 20) }
                Groove().padding(.horizontal, 20)
                RepliesHeader(count: thread.count, sort: $sort)
                ForEach(model.sorted(thread.replies, sort)) { ReplyBranch(reply: $0, style: .outline, author: thread.author).padding(.horizontal, 20).padding(.top, 10) }
                ForEach(thread.privates) { PrivateReply(reply: $0, style: .outline, author: thread.author).padding(.horizontal, 12).padding(.top, 8) }
            }
            .padding(.bottom, 24)
        }
        .paper()
    }
}

struct CardsThread: View {
    let thread: NoteThread
    @Binding var sort: ReplySort
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 12) {
                VStack(alignment: .leading, spacing: 0) {
                    ChainView(notes: thread.chain, horizontal: 16)
                    if let last = thread.chain.last { ActionRow(note: last).padding(.horizontal, 8) }
                }
                .threadCard(p.bg)
                RepliesHeader(count: thread.count, sort: $sort, inset: 4)
                ForEach(model.sorted(thread.replies, sort)) { r in
                    ReplyBranch(reply: r, style: .cards, author: thread.author).padding(14)
                        .threadCard(r.author == thread.author ? p.authorCard : p.bg)
                }
                ForEach(thread.privates) { ReplyRow(reply: $0, style: .cards, threadAuthor: thread.author).padding(14).threadCard(p.privateTint.mix(over: p.bg)) }
            }
            .padding(16)
        }
        .scrollContentBackground(.hidden)
        .background(p.recessed)
    }
}

struct FootnoteThread: View {
    let thread: NoteThread
    @Binding var sort: ReplySort
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ChainView(notes: thread.chain, showHandle: true)
                if let last = thread.chain.last { ActionRow(note: last).padding(.horizontal, 20) }
                Groove().padding(.horizontal, 20)
                RepliesHeader(count: thread.count, sort: $sort, serif: true)
                ForEach(model.sorted(thread.replies, sort)) { FootnoteItem(reply: $0, author: thread.author, parent: thread.author) }
                ForEach(thread.privates) { PrivateReply(reply: $0, style: .footnote, author: thread.author).padding(.horizontal, 12).padding(.top, 8) }
            }
            .padding(.bottom, 24)
        }
        .paper()
    }
}

/// Focused branch (footnote layout): compact ancestors, the reply as hero, its replies below.
struct FocusedReplyView: View {
    let path: [Reply]
    let author: String
    var lead: [Note] = []
    @Environment(\.palette) private var p
    var body: some View {
        let node = path.last!
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ChainView(notes: lead, compact: true, continues: true)
                ForEach(path.dropLast()) { CompactReply(reply: $0) }
                ReplyRow(reply: node, style: .footnote, threadAuthor: author, size: 44, hero: true).padding(.horizontal, 20)
                FootnoteHeader(count: node.total)
                ForEach(node.children) { FootnoteItem(reply: $0, author: author, parent: node.author, lead: lead, trail: path) }
            }
            .padding(.vertical, 8)
        }
        .paper()
        .navigationTitle("Reply").navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: Parts

/// Post + the author's own follow-ups as one block, avatars joined by a line.
struct ChainView: View {
    let notes: [Note]
    var compact = false
    var continues = false
    var showHandle = false
    var horizontal: CGFloat = 20
    @Environment(\.palette) private var p

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(notes.enumerated()), id: \.element.id) { i, n in
                let w = Sample.writer(n.author)
                HStack(alignment: .top, spacing: 12) {
                    VStack(spacing: 4) {
                        Avatar(writer: w, size: compact ? 28 : 44)
                        if continues || i < notes.count - 1 { Capsule().fill(p.rail).frame(width: 2).frame(maxHeight: .infinity) }
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(spacing: 6) {
                            NameLine(writer: w, font: compact ? .subheadline.weight(.semibold) : .headline)
                            if showHandle && !compact { HandlePill(writer: w) }
                            Text(n.at, format: .relative(presentation: .named)).font(.subheadline).foregroundStyle(p.fg3).lineLimit(1)
                            ReplyPolicyIcon(note: n, writer: w)
                            if notes.count > 1 && !compact {
                                Text("Thread \(i + 1)/\(notes.count)").font(.caption2.weight(.semibold)).foregroundStyle(p.fg2)
                                    .padding(.horizontal, 7).padding(.vertical, 3).background(p.recessed, in: RoundedRectangle(cornerRadius: 6))
                            }
                        }
                        if compact { PostText(text: n.text, font: .subheadline, color: p.fg2, lineLimit: 2) }
                        else { NoteBody(note: n).padding(.top, 2) }
                        if !compact, let e = Sample.edits[n.id], e.count > 1 { EditedRow(noteID: n.id, versions: e) }
                    }
                    .padding(.bottom, compact ? 10 : 14)
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel(notes.count > 1 ? "Part \(i + 1) of \(notes.count)" : "")
            }
        }
        .padding(.horizontal, horizontal).padding(.top, compact ? 4 : 12)
    }
}

struct ReplyRow: View {
    let reply: Reply
    var style: ThreadStyle
    var threadAuthor: String
    var replyingTo: String? = nil
    var size: CGFloat = 32
    var rail = false
    var hero = false
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p

    var body: some View {
        let w = Sample.writer(reply.author), serif = style == .footnote
        HStack(alignment: .top, spacing: 10) {
            VStack(spacing: 4) {
                Avatar(writer: w, size: size, ring: Sample.subTier(reply.author, of: threadAuthor))
                if rail { Capsule().fill(p.rail).frame(width: 2).frame(maxHeight: .infinity) }
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(w.name).font(serif ? .reading(.body).weight(.semibold) : .subheadline.weight(.semibold)).foregroundStyle(p.fg1).lineLimit(1)
                    if reply.author == threadAuthor && !hero { AuthorTag() }
                    if serif { HandlePill(writer: w) }
                    Text(reply.ago).font(serif ? .reading(.callout).italic() : .footnote).foregroundStyle(p.fg3)
                }
                if let to = reply.privateTo {
                    Label("Private mention · only you and \(to)", systemImage: "envelope.fill").font(.caption.weight(.medium)).foregroundStyle(p.link)
                }
                if let r = replyingTo { (Text("Replying to ").foregroundStyle(p.fg3) + Text(r).foregroundStyle(p.link)).font(.footnote) }
                PostText(text: reply.text, mention: serif || reply.privateTo != nil ? reply.mention : nil,
                         font: hero ? .body : serif ? .reading() : .subheadline)
                if !hero { ReplyActions(reply: reply, writer: w) }
            }
            .padding(.bottom, 12)
        }
    }
}

/// Outline + cards: a reply and its children, indented with a rail; folds at 4+ replies.
struct ReplyBranch: View {
    let reply: Reply
    var depth = 0
    var parent: String? = nil
    let style: ThreadStyle
    let author: String
    @State private var open: Bool
    @Environment(\.palette) private var p

    init(reply: Reply, depth: Int = 0, parent: String? = nil, style: ThreadStyle, author: String) {
        self.reply = reply; self.depth = depth; self.parent = parent; self.style = style; self.author = author
        _open = State(initialValue: reply.total <= 3)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Indentation stops at three levels; deeper replies say who they answer.
            ReplyRow(reply: reply, style: style, threadAuthor: author,
                     replyingTo: depth > 3 ? parent.map { "@" + Sample.writer($0).handle.split(separator: "@").first.map(String.init)! } : nil,
                     size: depth == 0 ? 36 : 30)
            if !reply.children.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    if open {
                        ForEach(reply.children) { ReplyBranch(reply: $0, depth: depth + 1, parent: reply.author, style: style, author: author) }
                    }
                    FoldPill(reply: reply, open: $open)
                }
                .padding(.leading, depth < 3 ? 12 : 0)
                .overlay(alignment: .leading) { if depth < 3 { Capsule().fill(p.rail).frame(width: 2) } }
                .padding(.leading, depth < 3 ? 17 : 0)
            }
        }
    }
}

/// Folded branch: who replied + how many. Tap to open; "Hide replies" folds it back.
struct FoldPill: View {
    let reply: Reply
    @Binding var open: Bool
    @Environment(\.palette) private var p
    var body: some View {
        Button { withAnimation(.smooth(duration: 0.22)) { open.toggle() } } label: {
            HStack(spacing: 8) {
                if !open {
                    HStack(spacing: -7) {
                        ForEach(reply.faces, id: \.self) { Avatar(writer: Sample.writer($0), size: 24).overlay(Circle().stroke(p.recessed, lineWidth: 2)) }
                    }
                }
                Text(open ? "Hide replies" : "\(reply.total) \(reply.total == 1 ? "reply" : "replies")")
                Image(systemName: open ? "chevron.up" : "chevron.down").font(.caption2.weight(.semibold)).foregroundStyle(p.fg3)
            }
            .font(.subheadline.weight(.medium)).foregroundStyle(p.fg1)
            .padding(.leading, open ? 12 : 5).padding(.trailing, 12).frame(minHeight: 34)
            .background(p.recessed, in: Capsule())
        }
        .buttonStyle(.plain).padding(.vertical, 6)
        .sensoryFeedback(.selection, trigger: open)
    }
}

/// Footnote: the reply, its first answer inline, and "N more replies" into a focused page.
struct FootnoteItem: View {
    let reply: Reply
    let author: String
    let parent: String
    var lead: [Note] = []
    var trail: [Reply] = []
    var body: some View {
        let first = reply.children.first
        VStack(alignment: .leading, spacing: 0) {
            ReplyRow(reply: withMention(reply, parent), style: .footnote, threadAuthor: author, size: 36, rail: first != nil)
            if let first {
                ReplyRow(reply: withMention(first, reply.author), style: .footnote, threadAuthor: author, size: 30).padding(.leading, 46)
                if reply.total > 1 {
                    NavigationLink { FocusedReplyView(path: trail + [reply], author: author, lead: lead) } label: {
                        Label("\(reply.total - 1) more \(reply.total - 1 == 1 ? "reply" : "replies")", systemImage: "chevron.right")
                            .labelStyle(TrailingIcon()).font(.reading(.callout).italic())
                    }
                    .padding(.leading, 86).padding(.bottom, 10)
                }
            }
        }
        .padding(.horizontal, 20).padding(.top, 6)
    }
    private func withMention(_ r: Reply, _ to: String) -> Reply {
        var r = r
        if r.mention == nil { r.mention = "@" + (Sample.writer(to).handle.split(separator: "@").first.map(String.init) ?? to) }
        return r
    }
}

struct PrivateReply: View {
    let reply: Reply
    let style: ThreadStyle
    let author: String
    @Environment(\.palette) private var p
    var body: some View {
        ReplyRow(reply: reply, style: style, threadAuthor: author)
            .padding([.horizontal, .top], 12)
            .background(p.privateTint, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .accessibilityHint("Only you and \(reply.privateTo ?? "") can see this")
    }
}

struct CompactReply: View {
    let reply: Reply
    @Environment(\.palette) private var p
    var body: some View {
        let w = Sample.writer(reply.author)
        HStack(alignment: .top, spacing: 12) {
            VStack(spacing: 4) { Avatar(writer: w, size: 28); Capsule().fill(p.rail).frame(width: 2).frame(maxHeight: .infinity) }
            VStack(alignment: .leading, spacing: 2) {
                Text(w.name).font(.subheadline.weight(.semibold)).foregroundStyle(p.fg1)
                Text(reply.text).font(.subheadline).foregroundStyle(p.fg2).lineLimit(2)
            }
            .padding(.bottom, 10)
        }
        .padding(.horizontal, 20)
    }
}

/// "13 replies." + Oldest first / Popular. Shared by every layout and the responses sheet.
struct RepliesHeader: View {
    let count: Int
    @Binding var sort: ReplySort
    var serif = false
    var inset: CGFloat = 20
    var noun = "reply"
    @Environment(\.palette) private var p
    var body: some View {
        HStack(spacing: 10) {
            Text("\(count) \(count == 1 ? noun : noun == "reply" ? "replies" : noun + "s").")
                .font(serif ? .reading(.title3).weight(.semibold) : .headline).foregroundStyle(p.fg1).lineLimit(1)
            Spacer(minLength: 0)
            Picker("Sort", selection: $sort) { ForEach(ReplySort.allCases) { Text($0.rawValue).tag($0) } }
                .pickerStyle(.segmented).fixedSize()
        }
        .padding(.horizontal, inset).padding(.top, 14).padding(.bottom, 6)
        .sensoryFeedback(.selection, trigger: sort)
    }
}

/// Reply · Repost (menu: Repost / Quote post) · Like · Bookmark · More, on every reply.
struct ReplyActions: View {
    let reply: Reply
    let writer: Writer
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let liked = model.liked.contains(reply.id), rp = model.reposted.contains(reply.id), saved = model.bookmarked.contains(reply.id)
        HStack(spacing: 0) {
            Button { model.composer = ComposerDraft(replyTo: reply.id) } label: { cell("bubble.left", reply.total) }
                .accessibilityLabel("Reply")
            Menu {
                Button(rp ? "Undo repost" : "Repost", systemImage: "arrow.2.squarepath") { withAnimation(.smooth(duration: 0.14)) { model.toggle(\.reposted, reply.id) } }
                Button("Quote post", systemImage: "quote.bubble") { model.composer = ComposerDraft(quote: reply.id) }
            } label: { cell("arrow.2.squarepath", reply.reposts + reply.quotes + (rp ? 1 : 0), tint: rp ? p.ok : nil) }
                .accessibilityLabel(rp ? "Reposted" : "Repost")
            Button { withAnimation(.smooth(duration: 0.14)) { model.toggle(\.liked, reply.id) } } label: { cell(liked ? "heart.fill" : "heart", reply.likes + (liked ? 1 : 0), tint: liked ? Color(hex: "#E0245E") : nil) }
                .accessibilityLabel(liked ? "Unlike" : "Like")
            Button { model.toggle(\.bookmarked, reply.id) } label: { cell(saved ? "bookmark.fill" : "bookmark", 0, tint: saved ? p.accent : nil) }
                .accessibilityLabel(saved ? "Remove bookmark" : "Bookmark")
            Menu {
                Button("View original", systemImage: "safari") {}
                Button("Copy link", systemImage: "link") {}
                Divider()
                Button("Mute \(writer.name)", systemImage: "speaker.slash") { model.muted[writer.id] = .some(nil); model.showToast("Muted \(writer.name).") { model.muted[writer.id] = nil } }
                Button("Block \(writer.name)", systemImage: "hand.raised", role: .destructive) { model.blocked.insert(writer.id); model.showToast("Blocked \(writer.name).") { model.blocked.remove(writer.id) } }
                Button("Report", systemImage: "exclamationmark.bubble", role: .destructive) {}
            } label: { cell("ellipsis", 0) }
                .accessibilityLabel("More")
        }
        .font(.footnote).foregroundStyle(p.fg3).buttonStyle(.plain)
        .padding(.leading, -8)
        .sensoryFeedback(.impact(weight: .light), trigger: liked)
    }
    private func cell(_ icon: String, _ n: Int, tint: Color? = nil) -> some View {
        HStack(spacing: 4) { Image(systemName: icon); if n > 0 { Text(n, format: .number.notation(.compactName)).monospacedDigit().contentTransition(.numericText()) } }
            .frame(maxWidth: .infinity, minHeight: 36, alignment: .leading).padding(.leading, 8)
            .foregroundStyle(tint ?? p.fg3).contentShape(Rectangle())
    }
}

/// Phanpy-style: who can reply sits as a small icon after the time, not in the action row.
struct ReplyPolicyIcon: View {
    let note: Note
    let writer: Writer
    @Environment(\.palette) private var p
    @State private var show = false
    var body: some View {
        if note.replyPolicy != .anyone {
            let first = writer.name.split(separator: " ").first.map(String.init) ?? writer.name
            let text = note.replyPolicy == .following ? "Only people \(first) follows can reply." : "Only people \(first) mentions can reply."
            Button { show = true } label: { Image(systemName: note.replyPolicy == .following ? "person.2.fill" : "at").imageScale(.small).foregroundStyle(p.fg3) }
                .buttonStyle(.plain).accessibilityLabel(text)
                .popover(isPresented: $show) { Text(text).font(.subheadline).padding(14).presentationCompactAdaptation(.popover) }
        }
    }
}

struct FootnoteHeader: View {
    let count: Int
    @Environment(\.palette) private var p
    var body: some View {
        VStack(spacing: 0) {
            Groove()
            HStack(alignment: .firstTextBaseline) {
                Text("Replies").font(.reading(.title2)).italic().foregroundStyle(p.fg1)
                Spacer()
                Text("\(count) \(count == 1 ? "reply" : "replies")").font(.subheadline).foregroundStyle(p.fg3)
            }
            .padding(.horizontal, 20).padding(.top, 18).padding(.bottom, 8)
        }
    }
}

struct AuthorTag: View {
    @Environment(\.palette) private var p
    var body: some View {
        Text("Author").font(.caption2.weight(.semibold)).foregroundStyle(p.link)
            .padding(.horizontal, 7).padding(.vertical, 3).background(p.link.opacity(0.12), in: Capsule())
    }
}

struct HandlePill: View {
    let writer: Writer
    @Environment(\.palette) private var p
    var body: some View {
        Text(writer.handle)
            .font(.caption2.monospaced()).foregroundStyle(p.fg3).lineLimit(1)
            .padding(.horizontal, 8).padding(.vertical, 3).overlay(Capsule().stroke(p.hairline))
    }
}

/// Glass capsule pinned above the keyboard / home indicator.
struct ReplyComposerBar: View {
    var prompt: String
    var serif = false
    var action: () -> Void
    @Environment(\.palette) private var p
    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Avatar(writer: Sample.writer("lina"), size: 36)
                Text(prompt).font(serif ? .reading().italic() : .body).foregroundStyle(p.fg3)
                Spacer(minLength: 0)
                Image(systemName: "arrow.up").font(.body.weight(.semibold)).foregroundStyle(p.onAccent)
                    .frame(width: 36, height: 36).background(p.accent, in: Circle())
            }
            .padding(6).padding(.leading, 2)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .capsule)
        .padding(.horizontal, 14).padding(.bottom, 8)
    }
}

struct TrailingIcon: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 3) { configuration.title; configuration.icon.imageScale(.small) }
    }
}

private struct ThreadCard: ViewModifier {
    let fill: Color
    func body(content: Content) -> some View {
        content.frame(maxWidth: .infinity, alignment: .leading)
            .background(fill, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
}
extension View { func threadCard(_ fill: Color) -> some View { modifier(ThreadCard(fill: fill)) } }
extension Color {
    /// Flattens a translucent tint over a background (cards need an opaque fill).
    func mix(over base: Color) -> Color { base.mix(with: self, by: 1) }
}
