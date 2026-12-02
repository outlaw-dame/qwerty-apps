import SwiftUI

@main
struct QwertyApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .appAppearance(model.appearance)
        }
        // A second scene type lets iPad, Mac and iPhone Duo (side-by-side multitasking)
        // open a post or article in its own window via openWindow(value:).
        WindowGroup("Post", for: Route.self) { $route in
            if let route {
                NavigationStack { route.destination }
                    .environment(model)
                    .appAppearance(model.appearance)
            }
        }
        #if targetEnvironment(macCatalyst)
        .defaultSize(width: 520, height: 760)
        #endif
    }
}
