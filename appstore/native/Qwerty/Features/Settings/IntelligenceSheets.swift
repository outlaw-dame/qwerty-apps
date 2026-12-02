import SwiftUI

/// Summaries of a post or a whole conversation (Settings → Intelligence → Summaries).
struct SummarySheet: View {
    let noteID: String
    let conversation: Bool
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var text: String?
    @State private var error: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let text { Text(text).font(.body).textSelection(.enabled) }
                    else if let error { Text(error).foregroundStyle(.secondary) }
                    else { ProgressView("Summarizing…").frame(maxWidth: .infinity) }
                    if text != nil, let p = model.intelligence.chatProvider {
                        Text("By \(model.intelligence.label(p)). AI can get things wrong; check the original.").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                .padding(20)
            }
            .navigationTitle(conversation ? "The conversation, in short" : "In short")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
        .task {
            guard let n = Sample.note(noteID) else { return }
            func flat(_ rs: [Reply]) -> [Reply] { rs.flatMap { [$0] + flat($0.children) } }
            let source = "\(Sample.writer(n.author).name): \(n.text)" + (conversation ? "\n\n" + flat(Sample.replies[noteID] ?? []).filter { !model.hides($0.author) }.map { "\(Sample.writer($0.author).name): \($0.text)" }.joined(separator: "\n\n") : "")
            do { text = try await model.intelligence.summarize(source, conversation: conversation) } catch { self.error = error.localizedDescription }
        }
    }
}

/// First translation: pick a language (changeable in Settings → Intelligence).
struct TranslateToSheet: View {
    let noteID: String
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    private static let langs: [(String, String)] = [("es", "Español"), ("fr", "Français"), ("de", "Deutsch"), ("pt", "Português"), ("ja", "日本語"), ("en", "English")]
    var body: some View {
        NavigationStack {
            List(Self.langs, id: \.0) { l in
                Button(l.1) { model.translateTo = l.0; dismiss(); if let n = Sample.note(noteID) { model.translate(n) } }
            }
            .navigationTitle("Translate to").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
        .presentationDetents([.medium])
    }
}

/// "Filter this post": add it to a keyword filter, or hide it ("Posts you filtered").
struct FilterPostSheet: View {
    let noteID: String
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(model.filters.filter { !$0.isTopic && $0.pack == nil && $0.id != "fposts" && !$0.statuses.contains(noteID) }) { f in
                        Button { model.filterPost(noteID, into: f.id); dismiss() } label: {
                            VStack(alignment: .leading, spacing: 2) { Text(f.title).foregroundStyle(.primary); Text(f.summary).font(.footnote).foregroundStyle(.secondary) }
                        }
                    }
                } header: { Text("Add to a filter") } footer: { Text("The post is filtered whatever it says, even if it’s from someone you follow.") }
                Section { Button("Hide this post", systemImage: "eye.slash") { model.filterPost(noteID, into: nil); dismiss() } }
            }
            .navigationTitle("Filter this post").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}

/// The translation under a post, with who translated it.
struct TranslationBox: View {
    let t: AppModel.Translation
    var dismiss: () -> Void
    @Environment(\.palette) private var p
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let text = t.text { Text(text).foregroundStyle(p.fg1) }
            else if let e = t.error { Text(e).font(.subheadline).foregroundStyle(p.fg2) }
            else { ProgressView().frame(maxWidth: .infinity, alignment: .leading) }
            HStack {
                Label(t.text != nil ? "Translated to \(t.lang)" + (t.by.isEmpty ? "" : " · \(t.by)") : t.error != nil ? "Couldn’t translate" : "Translating to \(t.lang)…", systemImage: "translate")
                    .font(.footnote).foregroundStyle(p.fg3)
                Spacer()
                Button(t.error != nil ? "Dismiss" : "Show original", action: dismiss).font(.footnote.weight(.semibold))
            }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
        .background(p.recessed, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

/// Activity → Filtered notifications: what the notification policy held back.
struct FilteredNotificationsView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        List {
            ForEach(HeldNotification.samples.filter { !model.heldAccepted.contains($0.id) && !model.heldDismissed.contains($0.id) }) { h in
                if let v = model.notificationPolicy.verdict(.mention, from: .init(youFollow: false, followsYou: false, newAccount: h.newAccount), privateMention: h.privateMention), v.level == .filter {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(h.name).font(.headline)
                        Text(h.handle).font(.caption.monospaced()).foregroundStyle(.secondary)
                        Text(h.text)
                        Text(v.reasons.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary)
                        HStack {
                            Button("Accept") { model.heldAccepted.insert(h.id); model.showToast("Notifications from \(h.name) now come through.") }.buttonStyle(.borderedProminent)
                            Button("Dismiss") { model.heldDismissed.insert(h.id) }.buttonStyle(.bordered)
                        }
                        .buttonBorderShape(.capsule)
                    }
                    .padding(.vertical, 4)
                }
            }
            Section { NavigationLink("Choose what gets filtered") { NotificationPolicyView() } }
        }
        .navigationTitle("Filtered notifications")
    }
}
