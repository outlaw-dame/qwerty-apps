import SwiftUI
import AVKit

/// Video podcasts. Immersive background; transport kept out of the fold with foldSafe().
/// Apple allows turning vertical toolbars off for a full-screen video player.
struct VideoPlayerView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.palette) private var p
    @State private var chrome = true
    @State private var panel: Panel?
    enum Panel: String, Identifiable { case replies, queue; var id: String { rawValue } }

    var body: some View {
        // Wide vs tall is measured from our own space — never from device orientation.
        GeometryReader { geo in
            let wide = geo.size.width > geo.size.height
            Arrangement(style: wide ? .overlay : .split) {
                VideoPlayer(player: model.player.av)
                    .aspectRatio(16 / 9, contentMode: .fit)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .onTapGesture { withAnimation(.easeOut(duration: 0.22)) { chrome.toggle() } }
            } secondary: {
                if chrome {
                    VStack(alignment: .leading, spacing: 16) {
                        Text(model.player.current?.title ?? "").font(.title3.weight(.semibold))
                        Transport()
                        HStack {
                            Button("Replies", systemImage: "bubble.left") { panel = .replies }
                            Button("Up next", systemImage: "list.bullet") { panel = .queue }
                        }
                        .buttonStyle(.glass)
                    }
                    .padding(20)
                    .foldSafe()
                    .transition(.opacity)
                }
            }
        }
        .foregroundStyle(.white)
        .background(p.immersive.ignoresSafeArea())
        .toolbarVerticalBehavior(.disabled)
        .overlay(alignment: .topLeading) {
            Button("Close", systemImage: "chevron.down") { dismiss() }
                .labelStyle(.iconOnly).buttonStyle(.glass).padding()
        }
        .sheet(item: $panel) { kind in
            NavigationStack {
                List { Text(kind == .replies ? "Replies" : "Up next") }
                    .navigationTitle(kind == .replies ? "Replies" : "Up next")
                    .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done", systemImage: "xmark") { panel = nil } } }
            }
            .presentationDetents([.medium, .large])
        }
        .persistentSystemOverlays(chrome ? .automatic : .hidden)
    }
}
