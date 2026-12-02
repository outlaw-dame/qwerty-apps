import SwiftUI

/// Article responses (3b, footnote by default). Medium detent first so the article stays visible;
/// at the large detent the header gains the author's avatar and the article title as a kicker
/// (like a full-page comments view). "8 responses." + Oldest first / Popular sit at the top.
/// On iPhone Duo the system moves sheets to the trailing half; on iPad / Mac it's a form sheet.
struct ResponsesSheet: View {
    let articleID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @Environment(\.dismiss) private var dismiss
    @State private var sort: ReplySort = .oldest
    @State private var detent: PresentationDetent = .fraction(0.6)

    var body: some View {
        let a = Sample.articles.first { $0.id == articleID }
        let author = a?.author ?? ""
        let all = model.sorted(Sample.responses[articleID] ?? [], sort)
        let privates = Sample.privateResponses[articleID] ?? []
        let style = model.responseStyle
        let total = all.reduce(0) { $0 + 1 + $1.total } + privates.count

        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: style == .cards ? 12 : 0) {
                    ForEach(all) { r in
                        switch style {
                        case .outline: ReplyBranch(reply: r, style: .outline, author: author).padding(.horizontal, 20).padding(.top, 10)
                        case .cards: ReplyBranch(reply: r, style: .cards, author: author).padding(14).threadCard(r.author == author ? p.authorCard : p.bg).padding(.horizontal, 16)
                        case .footnote: FootnoteItem(reply: r, author: author, parent: author)
                        }
                    }
                    ForEach(privates) { PrivateReply(reply: $0, style: style, author: author).padding(.horizontal, style == .cards ? 16 : 12).padding(.top, 8) }
                }
                .padding(.vertical, 8)
            }
            .scrollContentBackground(.hidden)
            .background(style == .cards ? p.recessed : p.bg)
            .safeAreaInset(edge: .top, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    if detent == .large, let a {
                        HStack(spacing: 8) {
                            Avatar(writer: Sample.writer(author), size: 22)
                            Text(a.title).font(.caption.weight(.semibold)).tracking(0.6).textCase(.uppercase)
                                .foregroundStyle(p.fg3).lineLimit(1)
                        }
                        .padding(.horizontal, 20).padding(.top, 12)
                        .accessibilityElement(children: .combine)
                        .accessibilityLabel("Responses to \(a.title) by \(Sample.writer(author).name)")
                        .transition(.opacity)
                    }
                    HStack(spacing: 8) {
                        RepliesHeader(count: total, sort: $sort, serif: style == .footnote, inset: 0, noun: "response")
                        Button("Close", systemImage: "xmark") { dismiss() }
                            .labelStyle(.iconOnly).buttonStyle(.glass).buttonBorderShape(.circle)
                    }
                    .padding(.leading, 20).padding(.trailing, 16).padding(.bottom, 4)
                }
                .background(style == .cards ? p.recessed : p.bg)
                .overlay(alignment: .bottom) { Groove() }
                .animation(.smooth(duration: 0.22), value: detent)
            }
            .toolbarVisibility(.hidden, for: .navigationBar)
            .safeAreaInset(edge: .bottom) {
                ReplyComposerBar(prompt: "Add a response…", serif: style == .footnote) { model.composer = ComposerDraft(replyTo: articleID) }
            }
        }
        .presentationDetents([.fraction(0.6), .large], selection: $detent)
        .presentationDragIndicator(.visible)
        .presentationBackgroundInteraction(.enabled(upThrough: .fraction(0.6)))
        .presentationSizing(.form)
    }
}
