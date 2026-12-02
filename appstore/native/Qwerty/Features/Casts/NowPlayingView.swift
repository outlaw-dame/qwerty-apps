import SwiftUI

/// Audio Now Playing. Artwork + transport is the primary view, transcript + chapters the
/// secondary. ArrangementView splits them across the fold on iPhone Duo (book pose) and
/// stacks them on iPhone.
struct NowPlayingView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.palette) private var p

    var body: some View {
        let e = model.player.current
        let show = e.flatMap { Sample.show($0.show) }
        NavigationStack {
            Arrangement(style: .split) {
                VStack(spacing: 24) {
                    AsyncImage(url: show?.art) { $0.resizable().scaledToFit() } placeholder: { Color(hex: show?.tone ?? "#333") }
                        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                        .frame(maxWidth: 360)
                        .hingeTilt()
                    VStack(spacing: 4) {
                        Text(e?.title ?? "").font(.title2.weight(.semibold))
                        Text(show?.title ?? "").foregroundStyle(.secondary)
                    }
                    Transport()
                }
                .padding(24)
            } secondary: {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        Text("Transcript").font(.headline)
                        ForEach(e?.transcript ?? [], id: \.t) { line in
                            Text(line.text).font(.reading(.title3))
                                .opacity(model.player.position >= Double(line.t) ? 1 : 0.45)
                        }
                    }
                    .padding(24)
                }
            }
            .foregroundStyle(.white)
            .background(Color(hex: show?.tone ?? "#101216").ignoresSafeArea())
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", systemImage: "chevron.down") { dismiss() }
                }
                ToolbarItem(placement: .topBarPinnedTrailing) {
                    Menu("More", systemImage: "ellipsis") {
                        Button("Share at current time", systemImage: "square.and.arrow.up") {}
                        Button("Clip", systemImage: "scissors") {}
                        Button("Go to show", systemImage: "square.stack") {}
                    }
                }
            }
        }
    }
}

struct Transport: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        let pl = model.player
        HStack(spacing: 32) {
            Button("Back 15 seconds", systemImage: "gobackward.15") { pl.skip(-15) }
            Button(pl.playing ? "Pause" : "Play", systemImage: pl.playing ? "pause.fill" : "play.fill") { pl.toggle() }
                .font(.system(size: 44))
            Button("Forward 30 seconds", systemImage: "goforward.30") { pl.skip(30) }
        }
        .labelStyle(.iconOnly).font(.title).buttonStyle(.plain)
    }
}
