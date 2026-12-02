import SwiftUI

struct ComposerDraft: Identifiable, Hashable {
    let id = UUID()
    var replyTo: String?
    var quote: String?
    var text = ""
}

struct ComposerView: View {
    @State var draft: ComposerDraft
    @Environment(\.dismiss) private var dismiss
    @State private var cw = false
    @State private var warning = ""
    @FocusState private var focused: Bool
    @Environment(AppModel.self) private var model
    @State private var helping = false

    var body: some View {
        NavigationStack {
            Form {
                if cw { TextField("Content warning", text: $warning) }
                TextField(draft.replyTo == nil ? "What's on your mind?" : "Write your reply", text: $draft.text, axis: .vertical)
                    .lineLimit(6...).focused($focused)
            }
            .navigationTitle(draft.quote != nil ? "Quote post" : draft.replyTo == nil ? "New note" : "Reply")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                // Placements chosen so the order survives vertical bars on iPhone Duo:
                // Close at the top, then the prominent Post.
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .topBarPinnedTrailing) {
                    Button("Post", systemImage: "arrow.up") { dismiss() }
                        .buttonStyle(.glassProminent).disabled(draft.text.isEmpty)
                }
                ToolbarItemGroup(placement: .bottomBar) {
                    Button("Photo", systemImage: "photo") {}
                    Button("Content warning", systemImage: "exclamationmark.triangle") { cw.toggle() }
                    Button("Audience", systemImage: "globe") {}
                    if model.intelligence.isOn(\.write) {
                        Menu {
                            ForEach(Intelligence.Rewrite.allCases) { how in
                                Button(how.rawValue) {
                                    let before = draft.text; helping = true
                                    Task {
                                        do { draft.text = try await model.intelligence.rewrite(before, how); model.showToast("Done.") { draft.text = before } }
                                        catch { model.showToast(error.localizedDescription) }
                                        helping = false
                                    }
                                }
                            }
                        } label: { Label("Writing help", systemImage: helping ? "ellipsis" : "sparkles") }
                        .disabled(draft.text.isEmpty || helping)
                    }
                }
            }
            .onAppear { focused = true }
        }
        .presentationDetents([.large])
    }
}
