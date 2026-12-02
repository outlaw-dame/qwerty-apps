import SwiftUI

/// Bottom glass toast with optional Undo, shared by moderation, suggestions, Casts and history.
struct Toast: Identifiable, Equatable {
    let id = UUID()
    var text: String
    var undo: (() -> Void)?
    static func == (a: Toast, b: Toast) -> Bool { a.id == b.id }
}

extension AppModel {
    func showToast(_ text: String, undo: (() -> Void)? = nil) {
        let t = Toast(text: text, undo: undo)
        withAnimation(.smooth(duration: 0.22)) { toast = t }
        AccessibilityNotification.Announcement(text).post()
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(undo == nil ? 3 : 5))
            if toast?.id == t.id { withAnimation(.smooth(duration: 0.22)) { toast = nil } }
        }
    }
}

struct ToastOverlay: View {
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    var body: some View {
        if let t = model.toast {
            HStack(spacing: 12) {
                Text(t.text).font(.subheadline).foregroundStyle(p.fg1).lineLimit(2)
                if let undo = t.undo {
                    Button("Undo") { undo(); withAnimation(.smooth(duration: 0.22)) { model.toast = nil } }
                        .font(.subheadline.weight(.semibold)).foregroundStyle(p.link).buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 18).frame(minHeight: 48)
            .glassEffect(.regular, in: .capsule)
            .padding(.bottom, 96).padding(.horizontal, 16)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }
}
