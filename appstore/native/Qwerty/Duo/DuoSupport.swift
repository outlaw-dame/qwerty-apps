import SwiftUI

// iPhone Duo support, following Apple's "Preparing your app for iPhone Duo" (iOS 27.1 SDK).
// Rules this file enforces for the rest of the app:
//  • Never size from UIScreen.main or decide layout by idiom / orientation — use the space
//    SwiftUI offers (size classes, GeometryReader, onGeometryChange).
//  • Let system containers (TabView, NavigationSplitView, .toolbar) move bars to the vertical
//    trailing edge; don't draw custom bars.
//  • Scrolling content is never displaced around the fold.
//  • iOS 27.1 APIs (ArrangementView, reservedRegions, onHingeChange) are progressive
//    enhancements with a fallback for iOS 26 / 27.0, iPad and Mac.

/// Primary + secondary pair (player + transcript, article + comments).
/// iOS 27.1: system ArrangementView (moves around the fold, flips stacks automatically).
/// Earlier: ViewThatFits between side-by-side and stacked.
struct Arrangement<Primary: View, Secondary: View>: View {
    enum Style { case split, overlay }
    var style: Style = .split
    @ViewBuilder var primary: Primary
    @ViewBuilder var secondary: Secondary

    var body: some View {
        if #available(iOS 27.1, *) {
            ArrangementView { primary } secondary: { secondary }
                .arrangementViewStyle(style == .split ? .split : .overlay)
        } else {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 0) { primary.frame(minWidth: 360); secondary.frame(minWidth: 320, maxWidth: 420) }
                VStack(spacing: 0) { primary; secondary }
            }
        }
    }
}

/// Keeps a coherent group of manually positioned controls (e.g. the video player's
/// transport) out of the fold and the inner camera. Lists/ScrollViews don't need this.
struct FoldSafe: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 27.1, *) {
            GeometryReader { proxy in
                let fold = proxy.reservedRegions(kind: .division).first(where: \.isActive)?.frame
                let camera = proxy.reservedRegions(kind: .occlusion).first(where: \.isActive)?.frame
                content
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                    // Book pose: controls move as one unit to the trailing half, nearest
                    // to where they'll be when the device closes.
                    .padding(.leading, fold.map { $0.maxX - proxy.frame(in: .local).minX } ?? 0)
                    .padding(.top, camera.map { max(0, $0.maxY) } ?? 0)
            }
        } else {
            content
        }
    }
}
extension View { func foldSafe() -> some View { modifier(FoldSafe()) } }

/// Optional hinge-driven effect. Never used to decide layout.
struct HingeTilt: ViewModifier {
    @State private var amount = 0.0
    func body(content: Content) -> some View {
        if #available(iOS 27.1, *) {
            content
                .scaleEffect(1 + amount * 0.04)
                .onHingeChange { _, context in
                    if let h = context.hinge, h.status == .partiallyOpen {
                        amount = min(max(h.angle.degrees / 180, 0), 1)
                    } else { amount = 0 }
                }
        } else { content }
    }
}
extension View { func hingeTilt() -> some View { modifier(HingeTilt()) } }

/// Hero images and video: fill on compact width, fit on wide surfaces so nothing important
/// is cropped on the inner display (Apple: "Check full-bleed media").
struct AdaptiveFill: ViewModifier {
    var ratio: CGFloat
    @Environment(\.horizontalSizeClass) private var h
    func body(content: Content) -> some View {
        content.aspectRatio(ratio, contentMode: h == .compact ? .fill : .fit)
    }
}
