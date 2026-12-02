import SwiftUI

/// Tab bar on compact width; sidebar on iPad, Mac and the iPhone Duo inner display.
/// On iOS 27.1 the system moves this tab bar to the vertical trailing edge on Duo's outer display.
struct RootView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p

    var body: some View {
        @Bindable var model = model
        TabView(selection: $model.tab) {
            // Newsfeed (default) folds Read into the first tab; Home + Read keeps both (Settings → Appearance → Feed layout).
            Tab(model.feedLayout == .newsfeed ? "Newsfeed" : "Home", systemImage: model.feedLayout == .newsfeed ? "newspaper" : "house", value: AppTab.home) { HomeView() }
            Tab("Read", systemImage: "book", value: AppTab.read) { ReadView() }
                .hidden(model.feedLayout == .newsfeed)
            Tab("Casts", systemImage: "waveform", value: AppTab.casts) { CastsView() }
            Tab("Activity", systemImage: "bell", value: AppTab.activity) { ActivityView() }
                .badge(3)
            Tab("Communities", systemImage: "person.3", value: AppTab.communities) { CommunitiesView() }
                .defaultVisibility(.hidden, for: .tabBar)   // sidebar only; reached from Home on iPhone
            Tab("Profile", systemImage: "person.crop.circle", value: AppTab.profile) { MeView() }
            Tab(value: AppTab.search, role: .search) { SearchView() }
        }
        .tabViewStyle(.sidebarAdaptable)
        .tabBarMinimizeBehavior(.onScrollDown)
        .tabViewBottomAccessory {
            if model.player.current != nil { MiniPlayer() }
        }
        .sheet(item: $model.composer) { draft in ComposerView(draft: draft) }
        .sheet(item: $model.sheet) { $0.content }
        .fullScreenCover(item: $model.viewer) { MediaViewer(viewer: $0) }
        .overlay(alignment: .bottom) { ToastOverlay() }
        .environment(\.openURL, OpenURLAction { model.open($0) })
        .fullScreenCover(isPresented: Binding(get: { !model.onboarded }, set: { _ in })) { OnboardingView() }
    }
}

/// Every tab root uses the same split: list + detail. Collapses to a single stack when
/// iPhone Duo closes (Apple: "columns will collapse to single-stack navigation"),
/// keeping the selection because it lives in AppModel.
struct SplitRoot<Sidebar: View>: View {
    @Binding var selection: Route?
    var empty: String
    @ViewBuilder var sidebar: Sidebar
    @Environment(\.palette) private var p

    var body: some View {
        NavigationSplitView {
            sidebar.navigationSplitViewColumnWidth(min: 340, ideal: 380, max: 440)
        } detail: {
            NavigationStack {
                Group {
                    if let selection { selection.destination } else {
                        ContentUnavailableView(empty, systemImage: "text.alignleft").foregroundStyle(p.fg3)
                    }
                }
                .navigationDestination(for: Route.self) { $0.destination }
            }
        }
        .navigationSplitViewStyle(.balanced)
    }
}

/// Prominent compose action — pinned so it keeps its place when bars go vertical.
struct ComposeToolbar: ToolbarContent {
    @Environment(AppModel.self) private var model
    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarPinnedTrailing) {
            Button("New note", systemImage: "square.and.pencil") { model.composer = ComposerDraft() }
                .buttonStyle(.glassProminent)
        }
    }
}
