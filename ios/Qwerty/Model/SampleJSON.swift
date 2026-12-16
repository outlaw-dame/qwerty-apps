import Foundation

/// Loose JSON tree, so `Resources/sample.json` can keep the PWA's exact shapes
/// (exported from AniF7v4's class fields: W, CX, N, A, EDITS, ALT, SHOWS, EP, VID, EVS, …).
/// Regenerate the file from the PWA rather than editing it by hand.
enum JSON: Decodable {
    case s(String), n(Double), b(Bool), a([JSON]), o([String: JSON]), null

    init(from d: Decoder) throws {
        let c = try d.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let v = try? c.decode(Bool.self) { self = .b(v) }
        else if let v = try? c.decode(Double.self) { self = .n(v) }
        else if let v = try? c.decode(String.self) { self = .s(v) }
        else if let v = try? c.decode([JSON].self) { self = .a(v) }
        else { self = .o(try c.decode([String: JSON].self)) }
    }
    subscript(k: String) -> JSON { if case .o(let o) = self { o[k] ?? .null } else { .null } }
    subscript(i: Int) -> JSON { if case .a(let a) = self, a.indices.contains(i) { a[i] } else { .null } }
    var str: String? { switch self { case .s(let v): v; case .n(let v): v == v.rounded() ? String(Int(v)) : String(v); default: nil } }
    var int: Int? { switch self { case .n(let v): Int(v); case .s(let v): Int(v); default: nil } }
    var bool: Bool { if case .b(let v) = self { v } else { false } }
    var arr: [JSON] { if case .a(let v) = self { v } else { [] } }
    var obj: [String: JSON] { if case .o(let v) = self { v } else { [:] } }
    var isNull: Bool { if case .null = self { true } else { false } }
}

/// A past version of an edited note (PWA `EDITS`, newest first).
struct EditVersion: Hashable {
    var at: String
    var text: String
    var original = false
    var audience: Note.Audience = .everyone
}

enum PWA {
    static let root: JSON = {
        guard let url = Bundle.main.url(forResource: "sample", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let j = try? JSONDecoder().decode(JSON.self, from: data) else { return .null }
        return j
    }()

    /// "25m", "2h", "1d" → seconds ago.
    static func ago(_ s: String) -> TimeInterval {
        let t = s.trimmingCharacters(in: .whitespaces)
        guard let unit = t.last, let n = Double(t.dropLast()) else { return 0 }
        return n * (unit == "m" ? 60 : unit == "h" ? 3600 : unit == "d" ? 86400 : unit == "w" ? 604_800 : 1)
    }
    /// "m:ss" → seconds.
    static func secs(_ s: String) -> Int {
        let p = s.split(separator: ":").compactMap { Int($0) }
        return p.reduce(0) { $0 * 60 + $1 }
    }
    /// Dicebear serves SVG by default; AsyncImage needs a bitmap.
    /// "bundle:name.ext" is a file shipped in Resources/Media (open-licensed sample media; see CREDITS.md there).
    /// Apple's own formats are preferred when the bundle has them (see `appleFirst`).
    static func url(_ s: String?) -> URL? {
        guard let s else { return nil }
        if s.hasPrefix("bundle:") {
            for name in appleFirst(String(s.dropFirst(7))) {
                if let u = Bundle.main.url(forResource: name, withExtension: nil) { return u }
            }
            return nil
        }
        if s.hasPrefix("media/") { return local(s) }
        return URL(string: s.contains("dicebear.com") ? s.replacingOccurrences(of: "/svg?", with: "/png?") : s)
    }
    /// "media/…" is a path inside the PWA project. The app ships those files in a `media` folder
    /// (a folder reference in project.yml, so the paths stay the same), so the feed works offline.
    /// AsyncImage can't draw SVG: SVG avatars and link favicons ship as PNG siblings.
    static func local(_ path: String) -> URL? {
        guard let root = Bundle.main.resourceURL else { return nil }
        let p = path.hasSuffix(".svg") ? String(path.dropLast(4)) + ".png" : path
        for name in appleFirst(p) {
            let u = root.appendingPathComponent(name)
            if FileManager.default.fileExists(atPath: u.path) { return u }
        }
        return nil
    }
    /// Media formats on Apple devices, best first; the plain file stays as the fallback:
    ///   audio  x.aac.mp4 -> x.alac.mp4  Apple Lossless (M4A-branded MP4), then AAC
    ///   video  x.mp4     -> x.hevc.mp4  HEVC/H.265 (hvc1), then H.264
    ///   images AVIF as-is: ImageIO decodes AVIF on iOS 16+, and the app's floor is iOS 26.
    /// Every device that runs iOS 26 decodes HEVC in hardware and plays ALAC, so AAC/H.264 are only
    /// reached when a sibling file wasn't bundled. Siblings come from tools/encode-audio.sh and
    /// tools/encode-video.sh, the same files the PWA serves.
    static func appleFirst(_ name: String) -> [String] {
        if name.hasSuffix(".aac.mp4") { return [String(name.dropLast(8)) + ".alac.mp4", name] }
        if name.hasSuffix(".mp4"), !name.hasSuffix(".hevc.mp4"), !name.hasSuffix(".alac.mp4") {
            return [String(name.dropLast(4)) + ".hevc.mp4", name]
        }
        return [name]
    }
    static func audience(_ j: JSON) -> Note.Audience { j.str == "paid" ? .paid : j.str == "followers" ? .followers : .everyone }

    // MARK: Accounts

    static func writers() -> [String: Writer] {
        var out: [String: Writer] = [:]
        for (k, w) in root["W"].obj {
            let kind: Writer.Kind = w["bot"].bool ? .bot : w["orgAcct"].bool ? .org : w["pro"].bool ? .journalist
                : w["creator"].bool ? (w["paid"].bool ? .creator : .writer) : w["me"].bool ? .writer : .person
            var x = Writer(id: k, name: w["name"].str ?? k, handle: w["handle"].str ?? "@\(k)", bio: w["bio"].str ?? "",
                           avatar: url(w["avatar"].str), kind: kind, verified: w["verified"].bool, locked: w["locked"].bool,
                           publication: (w["pub"].str).flatMap { $0.isEmpty ? nil : $0 })
            x.price = w["price"].str; x.subscribers = w["subs"].str; x.since = w["since"].str
            x.role = w["role"].str; x.org = w["org"].str; x.me = w["me"].bool
            x.botBy = w["botBy"].str; x.botVia = w["botVia"].str; x.botOpName = w["botOpName"].str; x.botContact = w["botContact"].str
            out[k] = x
        }
        // CR: people met through links and quotes who have no qwerty. profile data.
        for (k, c) in root["CR"].obj where out[k] == nil {
            out[k] = Writer(id: k, name: c["name"].str ?? k, handle: c["handle"].str ?? "@\(k)", bio: c["bio"].str ?? "",
                            avatar: url(c["avatar"].str), verified: c["verified"].bool, locked: c["locked"].bool)
        }
        return out
    }

    // MARK: Notes

    static let altMap = root["ALT"]

    static func alt(_ id: String, _ i: Int) -> String? {
        let a = altMap[id]
        if let s = a.str { return i == 0 ? s : nil }
        return a[i].str
    }

    static func note(_ n: JSON) -> Note? {
        guard let id = n["id"].str, let w = n["w"].str else { return nil }
        let when = (n["verb"].str ?? "").split(separator: "·").last.map(String.init) ?? ""
        var media: [Media] = []
        if let img = n["image"].str, let u = url(img) { media.append(Media(url: u, alt: alt(id, 0), aspect: 3 / 2)) }
        if let g = n["gif"].str, let u = url(g) { media.append(Media(url: u, alt: alt(id, 0), gif: true)) }
        let v = n["video"]
        if let src = v["src"].str, let u = url(src) {
            media.append(Media(url: u, alt: alt(id, 0), isVideo: true, aspect: 16 / 9, poster: url(v["poster"].str), duration: v["dur"].str))
        }
        for (i, m) in n["carousel"].arr.enumerated() {
            if let s = m.str, let u = url(s) { media.append(Media(url: u, alt: alt(id, i), aspect: 4 / 5)) }
            else if let src = m["v"].str, let u = url(src) {
                media.append(Media(url: u, alt: alt(id, i), isVideo: true, aspect: 4 / 5, poster: url(m["poster"].str), duration: m["dur"].str))
            }
        }
        let edits = root["EDITS"][id].arr.count
        var x = Note(id: id, author: w, text: PostText.normalize(n["text"].str ?? "", format: n["fmt"].str),
                     at: .now.addingTimeInterval(-ago(when)), media: media, cw: n["cw"].str, sensitive: n["sensitive"].bool,
                     audience: audience(n["aud"]), edits: max(0, edits - 1),
                     counts: (n["replies"].int ?? 0, n["reposts"].int ?? 0, n["likes"].int ?? 0), sensReason: n["sensReason"].str)
        x.quoteOf = n["quote"].str
        x.repostOf = n["repostOf"].str
        x.emoji = n["emoji"].bool
        x.article = n["attach"].str
        x.cast = n["cast"].bool
        let l = n["link"]
        if let t = l["title"].str {
            x.link = LinkCard(domain: l["domain"].str ?? "", title: t, desc: l["desc"].str ?? "", image: url(l["img"].str),
                              big: l["big"].bool, creator: l["creator"].str, discuss: l["discuss"].int)
        }
        return x
    }

    static func feed(_ key: String) -> [String] { root["N"][key].arr.compactMap { $0["id"].str } }
    static func notes() -> [Note] { (root["N"]["subs"].arr + root["N"]["popular"].arr + root["MINE"].arr).compactMap(note) }

    static func edits() -> [String: [EditVersion]] {
        root["EDITS"].obj.mapValues { $0.arr.map { EditVersion(at: $0["at"].str ?? "", text: $0["text"].str ?? "", original: $0["original"].bool, audience: audience($0["aud"])) } }
    }

    // MARK: Long-form

    static func articles() -> [Article] {
        root["A"].obj.compactMap { k, a in
            guard let t = a["title"].str else { return nil }
            var x = Article(id: k, author: a["w"].str ?? "", coAuthor: a["co"][0].str, title: t, dek: a["dek"].str ?? "",
                            hero: url(a["img"].str), body: a["paras"].arr.compactMap(\.str),
                            access: a["paid"].bool ? .paid : .free, minutes: a["min"].int ?? 5, date: a["date"].str ?? "", guide: a["guide"].bool)
            if root["received"][k].bool { x.access = .kept }
            return x
        }
        .sorted { $0.id.localizedStandardCompare($1.id) == .orderedAscending }
    }

    // MARK: Casts

    static func shows() -> [Show] {
        root["SHOWS"].obj.map { k, s in Show(id: k, title: s["name"].str ?? k, host: s["w"].str ?? "", art: url(s["art"].str), tone: s["tone"].str ?? "#243248") }
            .sorted { $0.id < $1.id }
    }
    static func episodes() -> [Episode] {
        root["EP"].obj.map { k, e in
            let vid = root["VID"][k]
            var x = Episode(id: k, show: e["show"].str ?? "", title: e["title"].str ?? "", summary: e["desc"].str ?? "", minutes: e["dur"].int ?? 0,
                            audio: url(root["AUD"][k].str),
                            video: url(vid["src"].str),
                            chapters: e["chapters"].arr.map { ($0[0].str ?? "", $0[1].int ?? 0) },
                            transcript: e["lines"].arr.map { (secs($0[0].str ?? "0"), $0[1].str ?? "") })
            x.date = e["date"].str
            x.highlight = e["hl"].int
            x.poster = url(vid["poster"].str)
            return x
        }
        .sorted { $0.id.localizedStandardCompare($1.id) == .orderedAscending }
    }
}

extension PostText {
    /// The PWA stores some posts as HTML or Misskey MFM. Until the MFM renderer lands,
    /// both are reduced to the inline Markdown PostText already understands.
    static func normalize(_ s: String, format: String?) -> String {
        switch format {
        case "html":
            var t = s
            let swaps: [(String, String)] = [("<strong>", "**"), ("</strong>", "**"), ("<em>", "*"), ("</em>", "*"),
                                             ("<li>", "• "), ("</li>", "\n"), ("</p>", "\n\n"), ("<br>", "\n")]
            for (a, b) in swaps { t = t.replacingOccurrences(of: a, with: b) }
            t = t.replacingOccurrences(of: ##"<a href="([^"#][^"]*)"[^>]*>([^<]*)</a>"##, with: "[$2]($1)", options: .regularExpression)
            t = t.replacingOccurrences(of: #"<[^>]+>"#, with: "", options: .regularExpression)
            return t.trimmingCharacters(in: .whitespacesAndNewlines)
        case "mfm":
            var t = s
            let emo = PWA.root["EMO"].obj.compactMapValues(\.str)
            for (name, hex) in emo {
                // U+FE0F asks for the emoji (Apple Color Emoji) form of text-default symbols such as ❤ and ✏.
                if let v = UInt32(hex, radix: 16), let sc = Unicode.Scalar(v) { t = t.replacingOccurrences(of: ":\(name):", with: String(sc) + (sc.properties.isEmojiPresentation ? "" : "\u{FE0F}")) }
            }
            // $[fn.args text] → text, innermost first.
            // $[blur …] stays hidden (a spoiler), so it becomes a placeholder rather than its text.
            while let r = t.range(of: #"\$\[[\w.=,]+ ([^\[\]]*)\]"#, options: .regularExpression) {
                let m = String(t[r])
                let inner = m.hasPrefix("$[blur") ? "(spoiler)" : String(m.replacingOccurrences(of: #"^\$\[[\w.=,]+ "#, with: "", options: .regularExpression).dropLast())
                t.replaceSubrange(r, with: inner)
            }
            t = t.replacingOccurrences(of: #"</?(center|small)>"#, with: "", options: .regularExpression)
            return t
        default:
            return s
        }
    }
}
