import SwiftUI

struct ReadView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        @Bindable var model = model
        SplitRoot(selection: $model.readSelection, empty: "Choose a story.") {
            List(selection: $model.readSelection) {
                ForEach(Sample.articles) { a in
                    ArticleCard(article: a).tag(Route.article(a.id))
                        .listRowInsets(.init(top: 8, leading: 20, bottom: 8, trailing: 20)).listRowBackground(p.bg)
                }
                SuggestedCarousel(context: .read)
            }
            .listStyle(.plain).paper()
            .navigationTitle("Read")
            .toolbar { ComposeToolbar() }
        }
    }
}

struct ArticleCard: View {
    let article: Article
    @Environment(\.palette) private var p
    var body: some View {
        let w = Sample.writer(article.author)
        VStack(alignment: .leading, spacing: 10) {
            AsyncImage(url: article.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                .frame(height: 180).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            Text(article.title).font(.reading(.title2)).italic().foregroundStyle(p.fg1)
            Text(article.dek).font(.subheadline).foregroundStyle(p.fg2).lineLimit(2)
            HStack(spacing: 8) {
                Avatar(writer: w, size: 24)
                Text(w.name).font(.footnote.weight(.medium)).foregroundStyle(p.fg2)
                if article.access == .paid { Label("Paid", systemImage: "star.fill").font(.caption).foregroundStyle(p.fg3) }
            }
        }
        .padding(.vertical, 8)
    }
}

/// Long-form reading: Newsreader, 640pt measure, Story context behind the hero in Dim.
struct ArticleView: View {
    let articleID: String
    @Environment(\.palette) private var p
    @Environment(AppModel.self) private var model
    var body: some View {
        if let a = Sample.articles.first(where: { $0.id == articleID }) {
            let w = Sample.writer(a.author)
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: 16) {
                        AsyncImage(url: a.hero) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
                            .modifier(AdaptiveFill(ratio: 3 / 2))
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        Text(a.title).font(.reading(.largeTitle)).foregroundStyle(p.fg1)
                        Text(a.dek).font(.reading(.title3)).italic().foregroundStyle(p.fg2)
                        NavigationLink(value: Route.writer(w.id)) {
                            HStack(spacing: 10) { Avatar(writer: w, size: 36); VStack(alignment: .leading, spacing: 2) { Text(a.coAuthor == nil ? "Written by" : "Co-written by").font(.caption).foregroundStyle(p.fg3); NameLine(writer: w, font: .subheadline.weight(.semibold)); Text(w.handle).font(.caption.monospaced()).foregroundStyle(p.fg3)
                                HStack(spacing: 4) { Text(a.bylineMeta); if a.access == .paid { Image(systemName: "star.fill").imageScale(.small); Text("Paid") } }.font(.caption).foregroundStyle(p.fg3) } }
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(20).surface(.story)
                    VStack(alignment: .leading, spacing: 18) {
                        Button { } label: {
                            HStack(spacing: 12) {
                                Image(systemName: "play.fill").foregroundStyle(p.onAccent).frame(width: 44, height: 44).background(p.accent, in: Circle())
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("Listen to this post").font(.subheadline.weight(.semibold)).foregroundStyle(p.fg1)
                                    Text("Read by \(w.name.split(separator: " ").first ?? "")").font(.footnote).foregroundStyle(p.fg3)
                                }
                                Spacer(minLength: 0)
                            }
                            .padding(12).background(p.recessed, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        ForEach(a.body, id: \.self) { Text($0).font(.reading()).lineSpacing(6).foregroundStyle(p.fg1) }
                    }
                    .padding(20)
                    let count = (Sample.responses[a.id] ?? []).reduce(0) { $0 + 1 + $1.total } + (Sample.privateResponses[a.id] ?? []).count
                    Button { model.sheet = .responses(a.id) } label: { Label("\(count) responses.", systemImage: "bubble.left") }
                        .buttonStyle(.glass).controlSize(.large).frame(maxWidth: .infinity).padding(.bottom, 32)
                }
                .frame(maxWidth: 640).frame(maxWidth: .infinity)
            }
            .paper()
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(for: Route.self) { $0.destination }
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    let saved = model.savedArticles[a.id] != nil
                    Button(saved ? "Remove from saved" : "Save for later", systemImage: saved ? "bookmark.fill" : "bookmark") { model.toggleSaved(a.id) }
                        .sensoryFeedback(.selection, trigger: saved)
                }
                ToolbarItem(placement: .primaryAction) { Button("Responses", systemImage: "bubble.left") { model.sheet = .responses(a.id) } }
                ToolbarItem(placement: .primaryAction) { ShareLink(item: URL(string: "https://qwerty.social/a/\(a.id)")!) }
            }
        }
    }
}
