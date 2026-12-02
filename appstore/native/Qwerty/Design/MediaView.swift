import SwiftUI
import AVKit

/// Inline media for posts: one photo / video / GIF, or a carousel (1 / N + dots).
/// ALT badge bottom-left opens the description as a see-through overlay on the bottom of the media
/// (`AltOverlay`, the same style as the PWA and the mock), so the photo stays visible while it's read.
/// Sensitive media blurs behind a "Show photo / video / GIF" pill with the author's reason; the eye-slash re-hides it.
/// Tapping opens the Immersive viewer (#101216) on any appearance.
struct MediaView: View {
    let media: [Media]
    var sensitive = false
    var reason: String? = nil
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var shown = false
    @State private var page = 0
    @State private var altOpen = false

    var body: some View {
        let m = media[min(page, media.count - 1)], hidden = sensitive && !shown
        Group {
            if media.count == 1 { item(media[0], 0) } else {
                TabView(selection: $page) { ForEach(media.indices, id: \.self) { item(media[$0], $0).tag($0) } }
                    .tabViewStyle(.page(indexDisplayMode: .never))
            }
        }
        .aspectRatio(media[0].aspect, contentMode: .fit)
        .blur(radius: hidden ? 28 : 0).clipped()
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(alignment: .topTrailing) {
            HStack(spacing: 6) {
                if media.count > 1 && !hidden { Text("\(page + 1) / \(media.count)").font(.caption.weight(.semibold).monospacedDigit()).padding(.horizontal, 9).frame(height: 26).glassEffect(in: .capsule) }
                if sensitive && shown {
                    Button { withAnimation(.smooth(duration: 0.22)) { shown = false } } label: { Image(systemName: "eye.slash").frame(width: 30, height: 30) }
                        .buttonStyle(.plain).glassEffect(in: .circle).accessibilityLabel("Hide media")
                }
            }
            .padding(10)
        }
        .overlay(alignment: .bottom) {
            if media.count > 1 && !hidden {
                HStack(spacing: 5) { ForEach(media.indices, id: \.self) { Circle().fill(.white.opacity($0 == page ? 1 : 0.5)).frame(width: 6, height: 6) } }
                    .padding(.bottom, 12).accessibilityHidden(true)
            }
        }
        .overlay(alignment: .bottomLeading) {
            if m.alt != nil, !altOpen {
                // Stays on the photo while it's hidden as sensitive (faint, not tappable), as in the PWA.
                Button { withAnimation(.smooth(duration: 0.22)) { altOpen = true } } label: { Text("ALT").font(.caption2.weight(.bold)).padding(.horizontal, 7).frame(height: 24) }
                    .buttonStyle(.plain).glassEffect(in: .rect(cornerRadius: 6)).padding(10).accessibilityLabel("Show description")
                    .opacity(hidden ? 0.5 : 1).allowsHitTesting(!hidden).accessibilityHidden(hidden)
            }
        }
        .overlay(alignment: .bottomTrailing) {
            if !hidden && m.gif { Text("GIF").font(.caption2.weight(.bold)).padding(.horizontal, 7).frame(height: 24).glassEffect(in: .rect(cornerRadius: 6)).padding(10) }
        }
        .overlay(alignment: .bottom) {
            if altOpen, let alt = m.alt, !hidden {
                AltOverlay(text: alt) { withAnimation(.smooth(duration: 0.22)) { altOpen = false } }
                    .transition(.opacity)
            }
        }
        .overlay {
            if hidden {
                VStack(spacing: 8) {
                    Button { withAnimation(.smooth(duration: 0.22)) { shown = true } } label: {
                        Label(m.isVideo ? "Show video" : m.gif ? "Show GIF" : "Show photo", systemImage: "eye").font(.subheadline.weight(.semibold)).padding(.horizontal, 16).frame(minHeight: 44)
                    }
                    .buttonStyle(.plain).glassEffect(.regular.interactive(), in: .capsule)
                    Text(reason ?? "Marked sensitive by the author").font(.footnote.weight(.medium)).foregroundStyle(.white)
                        .shadow(color: .black.opacity(0.5), radius: 2, y: 1).multilineTextAlignment(.center).padding(.horizontal, 16)
                }
            }
        }
        .onChange(of: page) { altOpen = false }
    }

    private func item(_ m: Media, _ i: Int) -> some View {
        AsyncImage(url: m.isVideo ? (m.poster ?? m.url) : m.url) { $0.resizable().scaledToFill() } placeholder: { p.recessed }
            .overlay { if m.isVideo { Image(systemName: "play.fill").font(.title2).frame(width: 56, height: 56).glassEffect(in: .circle) } }
            .overlay(alignment: .bottomTrailing) { if let d = m.duration { Text(d).font(.caption.monospacedDigit()).padding(.horizontal, 7).frame(height: 22).glassEffect(in: .capsule).padding(10) } }
            .contentShape(Rectangle())
            .onTapGesture { if !(sensitive && !shown) { model.viewer = Viewer(media: media, index: i) } }
            .accessibilityLabel(m.alt ?? (m.isVideo ? "Video" : "Photo"))
            .accessibilityAddTraits(.isButton)
    }
}

/// Alt text over the bottom of the media. No blur: a black scrim (62 % at the bottom, 56 % behind the text,
/// fading to clear over its top 28 pt) keeps the photo visible while white subheadline text (15 pt) stays readable. 56 % is the
/// floor: over a pure white photo it still gives about 4.9:1 contrast (WCAG AA needs 4.5:1).
/// Same style everywhere: outlined ALT chip, round close button. Tapping anywhere on it closes it.
struct AltOverlay: View {
    let text: String
    var close: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 12) {
                    Text("ALT").font(.caption2.weight(.bold)).tracking(0.88)
                        .padding(.horizontal, 7).frame(height: 20)
                        .overlay { RoundedRectangle(cornerRadius: 6, style: .continuous).strokeBorder(.white.opacity(0.45), lineWidth: 1) }
                    Spacer(minLength: 0)
                    Image(systemName: "xmark").font(.caption.weight(.semibold))
                        .frame(width: 26, height: 26).background(.white.opacity(0.16), in: Circle())
                }
                Text(text).font(.subheadline).lineSpacing(3)
                    .shadow(color: .black.opacity(0.55), radius: 1, y: 1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .foregroundStyle(.white)
            .padding(.horizontal, 16).padding(.top, 38).padding(.bottom, 16)
        }
        .scrollBounceBehavior(.basedOnSize)
        .containerRelativeFrame(.vertical) { h, _ in h * 0.72 }
        .fixedSize(horizontal: false, vertical: true)
        .background {
            VStack(spacing: 0) {
                LinearGradient(colors: [.black.opacity(0), .black.opacity(0.56)], startPoint: .top, endPoint: .bottom).frame(height: 28)
                LinearGradient(colors: [.black.opacity(0.56), .black.opacity(0.62)], startPoint: .top, endPoint: .bottom)
            }
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: close)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Image description: \(text)")
        .accessibilityHint("Double-tap to hide")
        .accessibilityAddTraits(.isButton)
        .accessibilityAction(.escape, close)
    }
}

struct Viewer: Identifiable { let id = UUID(); var media: [Media]; var index: Int }

/// Immersive full-screen viewer: swipe between items, tap to hide controls, alt text as caption.
struct MediaViewer: View {
    let viewer: Viewer
    @Environment(\.palette) private var p
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var index = 0
    @State private var chrome = true

    var body: some View {
        ZStack {
            p.immersive.ignoresSafeArea()
            TabView(selection: $index) {
                ForEach(viewer.media.indices, id: \.self) { i in
                    let m = viewer.media[i]
                    Group {
                        if m.isVideo { VideoPage(url: m.url) } else {
                            AsyncImage(url: m.url) { $0.resizable().scaledToFit() } placeholder: { ProgressView().tint(.white) }
                        }
                    }
                    .tag(i).accessibilityLabel(m.alt ?? "")
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never)).ignoresSafeArea()
            .onTapGesture { withAnimation(reduceMotion ? nil : .smooth(duration: 0.22)) { chrome.toggle() } }
            if chrome {
                VStack {
                    HStack {
                        Button("Close", systemImage: "xmark") { dismiss() }.labelStyle(.iconOnly).buttonStyle(.glass).buttonBorderShape(.circle).controlSize(.large)
                        Spacer()
                        if viewer.media.count > 1 { Text("\(index + 1) / \(viewer.media.count)").font(.subheadline.monospacedDigit()).foregroundStyle(.white) }
                        Spacer()
                        ShareLink(item: viewer.media[index].url).labelStyle(.iconOnly).buttonStyle(.glass).buttonBorderShape(.circle).controlSize(.large)
                    }
                    Spacer()
                    if let alt = viewer.media[index].alt {
                        Text(alt).font(.subheadline).foregroundStyle(.white).frame(maxWidth: 640, alignment: .leading).padding(16)
                    }
                }
                .padding(.horizontal, 16).transition(.opacity)
            }
        }
        .environment(\.colorScheme, .dark)
        .onAppear { index = viewer.index }
        .onKeyPress(.escape) { dismiss(); return .handled }
    }
}

/// A post's video in the Immersive viewer. The system player's controls include mute and volume.
/// The audio session is set to .playback first: the default (.soloAmbient) goes silent when the
/// Ring/Silent switch is on, which is why a post's video could play without sound. A playing podcast pauses.
private struct VideoPage: View {
    let url: URL
    @Environment(AppModel.self) private var model
    @State private var player: AVPlayer?
    var body: some View {
        VideoPlayer(player: player)
            .onAppear {
                try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
                try? AVAudioSession.sharedInstance().setActive(true)
                if model.player.playing { model.player.pause() }
                player = AVPlayer(url: url); player?.play()
            }
            .onDisappear { player?.pause() }
    }
}
