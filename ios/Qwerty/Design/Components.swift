import SwiftUI

/// Memoji: there's no public API to render someone's Memoji, but iOS lets people pick one
/// themselves. In Edit profile, PhotosPicker plus the Memoji/sticker keyboard export a
/// transparent PNG, which we upload as the avatar and show over a soft tint (Writer.avatarTint).
struct Avatar: View {
    let writer: Writer
    var size: CGFloat = 44
    /// Subscriber ring (paid green, free soft purple) with a hairline gap, noticeable but quiet.
    var ring: SubTier? = nil
    @Environment(\.palette) private var p
    var body: some View {
        let shape = writer.kind == .org || writer.magazine ? AnyShape(RoundedRectangle(cornerRadius: size * 0.24, style: .continuous)) : AnyShape(Circle())
        AsyncImage(url: writer.avatar) { $0.resizable().scaledToFill().background(writer.avatarTint.map { Color(hex: $0) } ?? .clear) } placeholder: {
            if let s = writer.initialsStyle {
                Text(s.text).font(.system(size: size * 0.38, weight: .semibold)).foregroundStyle(Color(hex: s.fg))
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(hex: s.bg))
            } else {
                Text(writer.initials).font(.system(size: size * 0.38, weight: .semibold)).foregroundStyle(p.fg2)
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(p.raised)
            }
        }
        .frame(width: size, height: size)
        .clipShape(shape)
        .overlay { if let ring { shape.stroke(Color(hex: ring.hex), lineWidth: 1.5).padding(-3) } }
        .accessibilityElement()
        .accessibilityLabel(ring?.label ?? "")
        .accessibilityHidden(ring == nil)
    }
}

struct NameLine: View {
    let writer: Writer
    var font: Font = .headline
    @Environment(\.palette) private var p
    @State private var showBot = false
    var body: some View {
        HStack(spacing: 4) {
            Text(writer.name).font(font).foregroundStyle(p.fg1).lineLimit(1)
            if writer.verified { Image(systemName: "checkmark.seal.fill").foregroundStyle(p.link).imageScale(.small).accessibilityLabel("Verified") }
            if writer.bot {
                Button { showBot = true } label: { Image(systemName: "gearshape.2.fill").imageScale(.small).foregroundStyle(p.fg3) }
                    .buttonStyle(.plain).accessibilityLabel("Automated account")
            }
            if writer.magazine {
                Text("Magazine").font(.caption2.weight(.semibold)).foregroundStyle(p.fg2)
                    .padding(.horizontal, 6).padding(.vertical, 2).background(p.raised, in: Capsule())
            }
            if writer.locked { Image(systemName: "lock.fill").imageScale(.small).foregroundStyle(p.fg3).accessibilityLabel("Approves followers") }
        }
        .alert("Automated account", isPresented: $showBot) { Button("Okay", role: .cancel) {} } message: {
            Text("This account has been marked as automated by its owner.")
        }
    }
}

/// Follow / Requested / Following / Subscribe capsule, shared by profiles and suggestion cards.
struct RelationshipButton: View {
    let writer: Writer
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        let following = model.following.contains(writer.id), requested = model.requested.contains(writer.id)
        let label = following ? "Following" : requested ? "Requested" : writer.creator ? "Subscribe" : "Follow"
        let filled = !following && !requested
        Button { withAnimation(.smooth(duration: 0.22)) { model.toggleFollow(writer) } } label: {
            Label(label, systemImage: requested ? "hourglass" : following ? "checkmark" : "plus")
                .labelStyle(.titleOnly).font(.subheadline.weight(.semibold))
                .padding(.horizontal, 16).frame(minHeight: 36)
        }
        .buttonStyle(.plain)
        .foregroundStyle(filled ? p.onAccent : p.fg1)
        .background(filled ? p.accent : p.raised, in: Capsule())
        .sensoryFeedback(.selection, trigger: following)
    }
}

struct Groove: View {
    @Environment(\.palette) private var p
    var body: some View { Rectangle().fill(p.hairline).frame(height: 1) }
}

struct PaperBackground: ViewModifier {
    @Environment(\.palette) private var p
    func body(content: Content) -> some View { content.scrollContentBackground(.hidden).background(p.bg) }
}
extension View { func paper() -> some View { modifier(PaperBackground()) } }
