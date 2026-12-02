import SwiftUI
import AuthenticationServices

/// Flow B (guided). Welcome → sign in or create → interests → appearance → done.
/// Fediverse/Bluesky sign-in goes through ASWebAuthenticationSession, which shows the
/// system "Wants to Use … to Sign In" prompt.
struct OnboardingView: View {
    enum Step: Int, CaseIterable { case welcome, signIn, interests, appearance, done }
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuth
    @Environment(\.palette) private var p
    @State private var step: Step = .welcome
    @State private var account = ""
    @State private var topics: Set<String> = []
    private let allTopics = ["Writing", "Books", "Local news", "Design", "History", "Science", "Music", "Gaming", "Comics", "Food"]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    switch step {
                    case .welcome:
                        Text("qwerty.").font(.system(size: 56, weight: .heavy)).foregroundStyle(p.fg1)
                        Text("Read, listen and write with the people you choose. Your account works across the fediverse.").font(.reading(.title3)).foregroundStyle(p.fg2)
                        HStack {
                            Button("Create account") { step = .interests }.buttonStyle(.glassProminent)
                            Button("Sign in") { step = .signIn }.buttonStyle(.glass)
                        }.controlSize(.large)
                    case .signIn:
                        Text("Sign in").font(.largeTitle.bold())
                        TextField("Email, @you@server or Bluesky handle", text: $account)
                            .textContentType(.username).textInputAutocapitalization(.never).autocorrectionDisabled()
                            .padding(14).background(p.raised, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        Button("Continue") { Task { await signIn() } }.buttonStyle(.glassProminent).controlSize(.large).disabled(account.isEmpty)
                    case .interests:
                        Text("What do you like to read?").font(.largeTitle.bold())
                        FlowChips(items: allTopics, selected: $topics)
                        Button("Continue") { step = .appearance }.buttonStyle(.glassProminent).controlSize(.large)
                    case .appearance:
                        Text("Make it yours").font(.largeTitle.bold())
                        AppearanceView().frame(minHeight: 520)
                        Button("Continue") { step = .done }.buttonStyle(.glassProminent).controlSize(.large)
                    case .done:
                        Text("You're all set.").font(.largeTitle.bold())
                        Button("Start reading") { model.finishOnboarding() }.buttonStyle(.glassProminent).controlSize(.large)
                    }
                }
                .padding(24)
                .frame(maxWidth: 560, alignment: .leading)   // readable measure on the inner display / iPad
                .frame(maxWidth: .infinity)
            }
            .paper()
            .toolbar {
                if step != .welcome {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Back", systemImage: "chevron.left") { step = Step(rawValue: step.rawValue - 1) ?? .welcome }
                    }
                }
                if step == .interests {
                    ToolbarItem(placement: .primaryAction) { Button("Set up later") { step = .appearance } }
                }
            }
        }
    }

    private func signIn() async {
        let server = account.split(separator: "@").last.map(String.init) ?? "qwerty.social"
        guard let url = URL(string: "https://\(server)/oauth/authorize?response_type=code&client_id=qwerty&redirect_uri=qwerty://oauth&scope=read+write+follow") else { return }
        do {
            _ = try await webAuth.authenticate(using: url, callback: .customScheme("qwerty"), preferredBrowserSession: .shared, additionalHeaderFields: [:])
            model.finishOnboarding()
        } catch {}
    }
}

struct FlowChips: View {
    let items: [String]
    @Binding var selected: Set<String>
    @Environment(\.palette) private var p
    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 110), spacing: 10)], spacing: 10) {
            ForEach(items, id: \.self) { t in
                let on = selected.contains(t)
                Button { if on { selected.remove(t) } else { selected.insert(t) } } label: {
                    Text(t).font(.subheadline.weight(.medium)).frame(maxWidth: .infinity, minHeight: 44)
                        .foregroundStyle(on ? p.onAccent : p.fg1)
                        .background(on ? p.accent : p.raised, in: Capsule())
                }
                .buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}
