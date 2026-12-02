import SwiftUI

/// "Edited 40m ago · 2 edits · See history", under a post on its own page.
struct EditedRow: View {
    let noteID: String
    let versions: [EditVersion]
    @Environment(\.palette) private var p
    var body: some View {
        let n = versions.count - 1
        NavigationLink(value: Route.edits(noteID)) {
            HStack(spacing: 6) {
                Image(systemName: "pencil.line")
                Text("Edited \(versions.first?.at ?? "") ago · \(n) \(n == 1 ? "edit" : "edits")")
                Text("See history").foregroundStyle(p.link).fontWeight(.medium)
            }
            .font(.footnote).foregroundStyle(p.fg3).frame(minHeight: 44)
        }
        .buttonStyle(.plain)
    }
}

/// Edit history (PWA editsHtml): newest first, each version diffed word by word against the one
/// before it. Versions shared with a narrower audience than yours are sealed, and the version
/// after a sealed one is shown plain, so no diff leaks what it said.
struct EditHistoryView: View {
    let noteID: String
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p

    var body: some View {
        let note = Sample.note(noteID)
        let versions = Sample.edits[noteID] ?? []
        Group {
            if let note, model.canSee(note), !versions.isEmpty {
                let hidden = versions.map { !model.canSee(note, as: $0.audience) }
                let w = Sample.writer(note.author)
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        Label {
                            Text(hidden.contains(true)
                                 ? "Some earlier versions were only shared with \(audienceName(versions[hidden.firstIndex(of: true)!].audience, w)). They stay sealed."
                                 : "\(versions.count - 1) edits. Anyone who can see the post can see how it changed.")
                        } icon: { Image(systemName: hidden.contains(true) || note.audience != .everyone ? "lock" : "clock.arrow.circlepath") }
                        .font(.subheadline).foregroundStyle(p.fg2)
                        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                        .background(p.recessed, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                        .padding(.bottom, 20)

                        ForEach(Array(versions.enumerated()), id: \.offset) { i, v in
                            VersionRow(version: v, label: i == 0 ? "Current" : v.original ? "Original" : "Edited",
                                       older: i + 1 < versions.count && !hidden[i + 1] ? versions[i + 1].text : nil,
                                       sealed: hidden[i] ? audienceName(v.audience, w) : nil,
                                       last: i == versions.count - 1)
                        }
                    }
                    .padding(16).frame(maxWidth: 680).frame(maxWidth: .infinity)
                }
            } else {
                ContentUnavailableView("This history is private.", systemImage: "lock",
                                       description: Text("Only people who can see the post can see how it changed."))
            }
        }
        .paper()
        .navigationTitle("Edit history").navigationBarTitleDisplayMode(.inline)
    }

    private func audienceName(_ a: Note.Audience, _ w: Writer) -> String {
        a == .paid ? "paid subscribers of \(w.publication ?? w.name)" : "people who follow \(w.name.split(separator: " ").first ?? "")"
    }
}

private struct VersionRow: View {
    let version: EditVersion
    let label: String
    /// Previous version's text; nil = show plain (original, or the one before is sealed).
    let older: String?
    let sealed: String?
    let last: Bool
    @Environment(\.palette) private var p

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(spacing: 4) {
                Circle().fill(label == "Current" ? p.accent : p.rail).frame(width: 10, height: 10).padding(.top, 5)
                if !last { Capsule().fill(p.rail).frame(width: 2).frame(maxHeight: .infinity) }
            }
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 6) {
                    Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(p.fg1)
                    Text("· \(version.at) ago").font(.subheadline).foregroundStyle(p.fg3)
                    if version.audience != .everyone {
                        Image(systemName: version.audience == .paid ? "star.fill" : "person.2.fill").imageScale(.small).foregroundStyle(p.fg3)
                            .accessibilityLabel(version.audience == .paid ? "Paid subscribers only" : "Followers only")
                    }
                }
                if let sealed {
                    Label("This version was only shared with \(sealed).", systemImage: "lock.fill")
                        .font(.subheadline).foregroundStyle(p.fg2)
                        .padding(12).frame(maxWidth: .infinity, alignment: .leading)
                        .background(p.recessed, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                } else if let older {
                    Text(WordDiff.attributed(from: older, to: version.text, ins: p.ok, del: Color(hex: "#D64545")))
                        .font(.body).foregroundStyle(p.fg1).textSelection(.enabled)
                } else {
                    PostText(text: version.text)
                }
            }
            .padding(.bottom, 22)
        }
    }
}

/// Word-level LCS diff (PWA wdiff): insertions tinted sage, deletions struck through in red.
enum WordDiff {
    static func tokens(_ s: String) -> [String] {
        var out: [String] = [], cur = "", space = false
        for ch in s {
            let ws = ch.isWhitespace
            if !cur.isEmpty && ws != space { out.append(cur); cur = "" }
            cur.append(ch); space = ws
        }
        if !cur.isEmpty { out.append(cur) }
        return out
    }

    static func attributed(from a: String, to b: String, ins: Color, del: Color) -> AttributedString {
        let A = tokens(a), B = tokens(b), n = A.count, m = B.count
        var L = Array(repeating: Array(repeating: 0, count: m + 1), count: n + 1)
        for i in stride(from: n - 1, through: 0, by: -1) {
            for j in stride(from: m - 1, through: 0, by: -1) {
                L[i][j] = A[i] == B[j] ? L[i + 1][j + 1] + 1 : max(L[i + 1][j], L[i][j + 1])
            }
        }
        var out = AttributedString(), i = 0, j = 0
        func add(_ s: String, _ kind: Int) {
            var t = AttributedString(s)
            if kind > 0, !s.allSatisfy(\.isWhitespace) { t.foregroundColor = ins; t.backgroundColor = ins.opacity(0.16) }
            if kind < 0 { t.foregroundColor = del; t.strikethroughStyle = .single }
            out += t
        }
        while i < n && j < m {
            if A[i] == B[j] { add(B[j], 0); i += 1; j += 1 }
            else if L[i + 1][j] >= L[i][j + 1] { add(A[i], -1); i += 1 }
            else { add(B[j], 1); j += 1 }
        }
        while i < n { add(A[i], -1); i += 1 }
        while j < m { add(B[j], 1); j += 1 }
        return out
    }
}
