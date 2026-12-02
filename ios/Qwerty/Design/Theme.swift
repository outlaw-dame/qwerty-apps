import SwiftUI

/// Light · Dim · Dark · Automatic, eight accents. Values match the PWA (AniF7v4 ACC).
struct Appearance: Codable, Equatable {
    enum Mode: String, Codable, CaseIterable, Identifiable { case light, dim, dark, auto; var id: String { rawValue } }
    var mode: Mode = .auto
    var accent: Accent = .purple

    static func load() -> Appearance {
        guard let d = UserDefaults.standard.data(forKey: "qwerty-appearance"),
              let a = try? JSONDecoder().decode(Appearance.self, from: d) else { return .init() }
        return a
    }
    func save() { UserDefaults.standard.set(try? JSONEncoder().encode(self), forKey: "qwerty-appearance") }
}

enum Accent: String, Codable, CaseIterable, Identifiable {
    case purple, music, ink, claret, ochre, sage, slate, blue
    var id: String { rawValue }
    var label: String { self == .music ? "Red" : rawValue.capitalized }
    /// (fill, onFill, link) for light and dark looks.
    var light: (String, String, String) {
        switch self {
        case .purple: ("#5865F2", "#FFFFFF", "#5865F2")
        case .music:  ("#FA243C", "#FFFFFF", "#D61F33")
        case .ink:    ("#14141A", "#F5F4F1", "#3D5A99")
        case .claret: ("#8E2F2F", "#FFFFFF", "#8E2F2F")
        case .ochre:  ("#9A5410", "#FFFFFF", "#9A5410")
        case .sage:   ("#3F6B4C", "#FFFFFF", "#3F6B4C")
        case .slate:  ("#33456E", "#FFFFFF", "#33456E")
        case .blue:   ("#0060DF", "#FFFFFF", "#0060DF")
        }
    }
    var dark: (String, String, String) {
        switch self {
        case .purple: ("#5865F2", "#FFFFFF", "#949CF7")
        case .music:  ("#FA243C", "#FFFFFF", "#FF6B7A")
        case .ink:    ("#EAEAEE", "#101013", "#9DB2E6")
        case .claret: ("#E27C72", "#1A0E0D", "#E9948B")
        case .ochre:  ("#E8A75A", "#1E1408", "#EDB676")
        case .sage:   ("#86BC95", "#0D1A11", "#9CCAA9")
        case .slate:  ("#93A6D9", "#0E1322", "#A9B9E3")
        case .blue:   ("#4C9DFF", "#06101F", "#6AAEFF")
        }
    }
}

enum Look { case light, dim, dark }

/// Resolved palette, injected through the environment.
struct Palette {
    var look: Look
    var accent: Color, onAccent: Color, link: Color
    var bg: Color, raised: Color, recessed: Color
    var fg1: Color, fg2: Color, fg3: Color
    var hairline: Color
    var ok: Color
    /// Hybrid Dim presentation contexts.
    var story: Color, immersive: Color

    static func make(_ a: Appearance, system: ColorScheme) -> Palette {
        let look: Look = switch a.mode {
            case .light: .light
            case .dim: .dim
            case .dark: .dark
            case .auto: system == .dark ? .dim : .light
        }
        let t = look == .light ? a.accent.light : a.accent.dark
        let inkDim = look == .dim && a.accent == .ink
        switch look {
        case .light:
            return Palette(look: look, accent: Color(hex: t.0), onAccent: Color(hex: t.1), link: Color(hex: t.2),
                           bg: Color(hex: "#FBF8F3"), raised: Color(hex: "#F4EFE6"), recessed: Color(hex: "#EDE6DA"),
                           fg1: Color(hex: "#1A1714"), fg2: Color(hex: "#4A443D"), fg3: Color(hex: "#6E665C"),
                           hairline: Color(hex: "#1A1714").opacity(0.08), ok: Color(hex: "#3F6B4C"),
                           story: Color(hex: "#FBF8F3"), immersive: Color(hex: "#101216"))
        case .dim:
            return Palette(look: look, accent: Color(hex: t.0), onAccent: Color(hex: inkDim ? "#191C22" : t.1),
                           link: Color(hex: inkDim ? "#91B8F5" : t.2),
                           bg: Color(hex: "#191C22"), raised: Color(hex: "#30353F"), recessed: Color(hex: "#22262E"),
                           fg1: Color(hex: "#ECEDEF"), fg2: Color(hex: "#C4C6CC"), fg3: Color(hex: "#A0A3AB"),
                           hairline: .white.opacity(0.08), ok: Color(hex: "#86BC95"),
                           story: Color(hex: "#111A29"), immersive: Color(hex: "#101216"))
        case .dark:
            return Palette(look: look, accent: Color(hex: t.0), onAccent: Color(hex: t.1), link: Color(hex: t.2),
                           bg: .black, raised: Color(hex: "#1C1C1F"), recessed: Color(hex: "#111113"),
                           fg1: Color(hex: "#F2F2F4"), fg2: Color(hex: "#C7C7CC"), fg3: Color(hex: "#98989F"),
                           hairline: .white.opacity(0.1), ok: Color(hex: "#86BC95"),
                           story: .black, immersive: Color(hex: "#101216"))
        }
    }
}

/// Hybrid Dim presentation contexts. Not themes: the same look, three backgrounds.
/// Editorial = feeds, profiles, threads, article body. Story = article hero + byline.
/// Immersive = full-screen media, in every mode. Inline feed media never changes it.
enum Surface { case editorial, story, immersive }
extension Palette {
    func background(_ s: Surface) -> Color { switch s { case .editorial: bg; case .story: story; case .immersive: immersive } }
}
private struct SurfaceKey: EnvironmentKey { static let defaultValue = Surface.editorial }
extension EnvironmentValues { var surface: Surface { get { self[SurfaceKey.self] } set { self[SurfaceKey.self] = newValue } } }
private struct SurfaceModifier: ViewModifier {
    let surface: Surface
    @Environment(\.palette) private var p
    func body(content: Content) -> some View { content.environment(\.surface, surface).background(p.background(surface)) }
}
extension View {
    /// Paints the context's background and tells children which context they sit in.
    func surface(_ s: Surface) -> some View { modifier(SurfaceModifier(surface: s)) }
}

private struct PaletteKey: EnvironmentKey { static let defaultValue = Palette.make(.init(), system: .light) }
extension EnvironmentValues { var palette: Palette { get { self[PaletteKey.self] } set { self[PaletteKey.self] = newValue } } }

private struct AppearanceModifier: ViewModifier {
    let appearance: Appearance
    @Environment(\.colorScheme) private var system
    func body(content: Content) -> some View {
        let p = Palette.make(appearance, system: system)
        content
            .environment(\.palette, p)
            .tint(p.accent)
            .preferredColorScheme(appearance.mode == .auto ? nil : (appearance.mode == .light ? .light : .dark))
    }
}
extension View { func appAppearance(_ a: Appearance) -> some View { modifier(AppearanceModifier(appearance: a)) } }

extension Color {
    init(hex: String) {
        var v: UInt64 = 0
        Scanner(string: hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))).scanHexInt64(&v)
        self.init(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }
}

/// System font for UI (SF), Newsreader for long-form reading. Both scale with Dynamic Type.
extension Font {
    static func reading(_ style: Font.TextStyle = .body) -> Font {
        let size: CGFloat = switch style { case .largeTitle: 34; case .title: 28; case .title2: 22; case .title3: 20; default: 19 }
        return .custom("Newsreader", size: size, relativeTo: style)
    }
}
