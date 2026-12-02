import SwiftUI

struct CastsView: View {
    enum Seg: String, CaseIterable, Identifiable { case new = "New", popular = "Popular", forYou = "For you", liked = "Liked", paid = "Paid", history = "History", downloads = "Downloads"; var id: String { rawValue } }
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var seg: Seg = .new
    @State private var query = ""

    var body: some View {
        @Bindable var model = model
        SplitRoot(selection: $model.castsSelection, empty: "Choose an episode.") {
            List(selection: $model.castsSelection) {
                Section {
                    ScrollView(.horizontal) {
                        HStack(spacing: 12) {
                            ForEach(Sample.shows) { s in
                                VStack(alignment: .leading, spacing: 6) {
                                    AsyncImage(url: s.art) { $0.resizable().scaledToFill() } placeholder: { Color(hex: s.tone) }
                                        .frame(width: 132, height: 132).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                                    Text(s.title).font(.footnote.weight(.semibold)).foregroundStyle(p.fg1)
                                }
                            }
                        }.padding(.horizontal, 20)
                    }.scrollIndicators(.hidden)
                } header: { Text("Shows you follow").padding(.horizontal, 4) }
                .listRowInsets(.init()).listRowBackground(p.bg)

                Picker("Section", selection: $seg) { ForEach(Seg.allCases) { Text($0.rawValue).tag($0) } }
                    .pickerStyle(.segmented).listRowBackground(Color.clear)

                if seg == .new || seg == .popular || seg == .forYou { SuggestedCarousel(context: .casts) }
                ForEach(Sample.episodes) { e in EpisodeCard(episode: e).tag(Route.episode(e.id)).listRowBackground(p.bg) }
            }
            .listStyle(.plain).paper()
            .navigationTitle("Casts")
            .searchable(text: $query, prompt: "Search shows, or ask a question")
        }
    }
}

struct EpisodeCard: View {
    let episode: Episode
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let s = Sample.show(episode.show)
        let isCurrent = model.player.current?.id == episode.id && model.player.playing
        HStack(spacing: 14) {
            AsyncImage(url: s?.art) { $0.resizable().scaledToFill() } placeholder: { Color(hex: s?.tone ?? "#333") }
                .frame(width: 72, height: 72).clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            VStack(alignment: .leading, spacing: 4) {
                Text(s?.title ?? "").font(.caption.weight(.semibold)).foregroundStyle(p.fg3)
                Text(episode.title).font(.headline).foregroundStyle(p.fg1).lineLimit(2)
                Text("\(episode.video != nil ? "Video" : "Episode") · \(episode.minutes) min").font(.caption).foregroundStyle(p.fg3)
            }
            Spacer(minLength: 0)
            Button(isCurrent ? "Pause" : "Play", systemImage: isCurrent ? "pause.fill" : "play.fill") {
                isCurrent ? model.player.pause() : model.player.play(episode)
            }
            .labelStyle(.iconOnly).buttonStyle(.glass).controlSize(.large)
        }
        .padding(.vertical, 6)
    }
}

/// Sits in the tab view's bottom accessory (iOS 26) — the system places it above the
/// tab bar, or beside the vertical bar on iPhone Duo.
struct MiniPlayer: View {
    @Environment(AppModel.self) private var model
    @Environment(\.tabViewBottomAccessoryPlacement) private var placement
    @State private var open = false
    var body: some View {
        if let e = model.player.current {
            HStack(spacing: 12) {
                AsyncImage(url: Sample.show(e.show)?.art) { $0.resizable().scaledToFill() } placeholder: { Color.gray }
                    .frame(width: 32, height: 32).clipShape(RoundedRectangle(cornerRadius: 8))
                if placement != .inline { Text(e.title).font(.subheadline.weight(.medium)).lineLimit(1) }
                Spacer(minLength: 0)
                Button(model.player.playing ? "Pause" : "Play", systemImage: model.player.playing ? "pause.fill" : "play.fill") { model.player.toggle() }
                    .labelStyle(.iconOnly)
                Button("Close player", systemImage: "xmark") { model.player.dismiss() }.labelStyle(.iconOnly)
            }
            .padding(.horizontal, 12)
            .contentShape(Rectangle())
            .onTapGesture { open = true }
            .fullScreenCover(isPresented: $open) {
                if model.player.mode == .video { VideoPlayerView() } else { NowPlayingView() }
            }
        }
    }
}

struct EpisodeView: View {
    let episodeID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        if let e = Sample.episodes.first(where: { $0.id == episodeID }) {
            List {
                EpisodeCard(episode: e)
                Text(e.summary).foregroundStyle(p.fg2)
                if !e.chapters.isEmpty {
                    Section("Chapters") {
                        ForEach(e.chapters, id: \.start) { c in
                            Button { model.player.play(e, from: TimeInterval(c.start * 60)) } label: {
                                LabeledContent(c.title, value: "\(c.start):00")
                            }
                        }
                    }
                }
            }
            .paper().navigationTitle(e.title).navigationBarTitleDisplayMode(.inline)
        }
    }
}
