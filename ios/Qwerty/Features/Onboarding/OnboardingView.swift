import SwiftUI
import AuthenticationServices

/// Flow B (guided). Welcome → sign in or create → interests → appearance → done.
/// Fediverse/Bluesky sign-in goes through ASWebAuthenticationSession, which shows the
/// system "Wants to Use … to Sign In" prompt.
struct OnboardingView: View {
    enum Step: Int, CaseIterable { case welcome, signIn, interests, accounts, appearance, done }
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuth
    @Environment(\.palette) private var p
    @State private var step: Step = .welcome
    @State private var account = ""
    @State private var topics: Set<String> = []
    @State private var picked: [String: Writer] = [:]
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
                        Button("Continue") { step = suggestedPacks.isEmpty ? .appearance : .accounts }.buttonStyle(.glassProminent).controlSize(.large)
                    case .accounts:
                        Text("Accounts to follow").font(.largeTitle.bold())
                        Text("From Flipboard's federated accounts, picked for your interests. Follow whoever you like; you can change this any time.")
                            .font(.reading(.body)).foregroundStyle(p.fg2)
                        ForEach(suggestedPacks) { pack in FlipboardPackSection(pack: pack, picked: $picked) }
                        Button("Continue") { followPicked(); step = .appearance }.buttonStyle(.glassProminent).controlSize(.large)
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
                        Button("Back", systemImage: "chevron.left") { goBack() }
                    }
                }
                if step == .interests || step == .accounts {
                    ToolbarItem(placement: .primaryAction) { Button("Set up later") { step = .appearance } }
                }
            }
        }
    }

    private var suggestedPacks: [Flipboard.Pack] { Array(Flipboard.packs(for: topics).prefix(3)) }

    private func goBack() {
        // The accounts step is skipped when no pack matches the chosen interests.
        if step == .appearance, suggestedPacks.isEmpty { step = .interests; return }
        step = Step(rawValue: step.rawValue - 1) ?? .welcome
    }

    private func followPicked() {
        // Only people still on screen: picks made under interests the person has since changed are dropped.
        let shown = Set(suggestedPacks.flatMap { $0.members.prefix(FlipboardPackSection.preview) }.map { Flipboard.writer(handle: $0).id })
        for w in picked.values.sorted(by: { $0.handle < $1.handle }) where shown.contains(w.id) && !model.following.contains(w.id) { model.toggleFollow(w) }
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

/// One starter pack: its first few members with a Follow toggle. Choices are kept in `picked`
/// and applied when the person continues, so going back changes nothing.
struct FlipboardPackSection: View {
    let pack: Flipboard.Pack
    @Binding var picked: [String: Writer]
    @Environment(\.palette) private var p
    static let preview = 5

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(pack.name).font(.headline).foregroundStyle(p.fg1)
            Text(pack.bio).font(.subheadline).foregroundStyle(p.fg2)
            Text((pack.by.isEmpty ? "" : "By \(pack.by) · ") + "\(pack.total) \(pack.total == 1 ? "account" : "accounts")").font(.caption).foregroundStyle(p.fg3)
            ForEach(pack.members.prefix(Self.preview), id: \.self) { handle in
                let w = Flipboard.writer(handle: handle), on = picked[w.id] != nil
                HStack(spacing: 12) {
                    Avatar(writer: w, size: 40)
                    VStack(alignment: .leading, spacing: 2) {
                        NameLine(writer: w, font: .subheadline.weight(.semibold))
                        Text(w.handle).font(.caption.monospaced()).foregroundStyle(p.fg3).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    Button { if on { picked[w.id] = nil } else { picked[w.id] = w } } label: {
                        Text(on ? "Following" : "Follow").font(.subheadline.weight(.semibold)).padding(.horizontal, 14).frame(minHeight: 36)
                    }
                    .buttonStyle(.plain).foregroundStyle(on ? p.fg1 : p.onAccent)
                    .background(on ? p.raised : p.accent, in: Capsule())
                    .accessibilityLabel("\(on ? "Following" : "Follow") \(w.name)")
                }
            }
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        .background(p.raised.opacity(0.5), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}
