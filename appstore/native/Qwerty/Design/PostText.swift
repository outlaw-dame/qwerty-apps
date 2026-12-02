import SwiftUI

/// Post body: inline Markdown (bold, italic, links, code) plus linkified @handles and #tags.
/// Links use the qwerty:// scheme; RootView's openURL handler pushes the matching Route.
/// MFM ($[x ...]) is shown as plain text until the MFM renderer lands.
struct PostText: View {
    let text: String
    var mention: String? = nil
    var font: Font = .body
    var color: Color? = nil
    var lineLimit: Int? = nil
    @Environment(\.palette) private var p

    var body: some View {
        Text(Self.attributed(mention.map { $0 + " " + text } ?? text, link: p.link))
            .font(font).foregroundStyle(color ?? p.fg1).tint(p.link).lineLimit(lineLimit)
    }

    private static let re = try! NSRegularExpression(pattern: #"(?<![\w@/])([@#])([A-Za-z0-9_]+)(@[A-Za-z0-9.\-]+[A-Za-z0-9])?"#)

    static func attributed(_ s: String, link: Color) -> AttributedString {
        var a = (try? AttributedString(markdown: s, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(s)
        let plain = String(a.characters), ns = plain as NSString
        for m in re.matches(in: plain, range: NSRange(location: 0, length: ns.length)) {
            guard let r = Range(m.range, in: plain) else { continue }
            let token = ns.substring(with: m.range), sigil = ns.substring(with: m.range(at: 1)), name = ns.substring(with: m.range(at: 2))
            let url: URL? = sigil == "#"
                ? URL(string: "qwerty://tag/\(name.lowercased())")
                : Sample.writerID(forHandle: token).flatMap { URL(string: "qwerty://writer/\($0)") }
            guard let url else { continue }
            let lo = a.index(a.startIndex, offsetByCharacters: plain.distance(from: plain.startIndex, to: r.lowerBound))
            let hi = a.index(lo, offsetByCharacters: token.count)
            a[lo..<hi].link = url
            a[lo..<hi].foregroundColor = link
        }
        return a
    }
}

extension Sample {
    /// "@mara", "@mara@qwerty.social" → "mara".
    static func writerID(forHandle h: String) -> String? {
        let l = h.lowercased()
        return writers.values.first { $0.handle.lowercased() == l || $0.handle.lowercased().hasPrefix(l + "@") }?.id
    }
}
