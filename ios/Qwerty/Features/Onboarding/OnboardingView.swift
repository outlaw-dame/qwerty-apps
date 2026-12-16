import SwiftUI
import AuthenticationServices

/// Flow B (guided). qwerty.social is the only server. Create account: welcome, interests, your instance (hand-off),
/// accounts, appearance, done. Sign in: welcome, your instance (hand-off), done.
/// Both go through ASWebAuthenticationSession (OAuthSession.swift), which shows the system "Wants to Use … to Sign In" prompt.
/// Only the sign-in is real. Interests, accounts to follow and appearance still use sample data.
struct OnboardingView: View {
    enum Step { case welcome, instance, interests, accounts, appearance, done }
    enum Intent { case create, signIn }
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuth
    @Environment(\.palette) private var p
    @AccessibilityFocusState private var headingFocused: Bool
    @State private var step: Step = .welcome
    @State private var intent: Intent = .create
    @State private var busy = false
    @State private var message: String?
    @State private var cancelled = false
    @State private var signedIn = false
    @State private var signedInAs: String?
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
                            .accessibilityAddTraits(.isHeader).accessibilityFocused($headingFocused)
                        Text("Read, listen and write with the people you choose. Your account works across the fediverse.").font(.reading(.title3)).foregroundStyle(p.fg2)
                        ViewThatFits(in: .horizontal) {
                            HStack { welcomeButtons }
                            VStack(alignment: .leading) { welcomeButtons }
                        }.controlSize(.large)
                    case .instance:
                        heading(intent == .create ? "Continue on qwerty.social" : "Sign in")
                        Text(intent == .create ? "You’ll create your account on qwerty.social, then come back here." : "You’ll sign in on qwerty.social, then come back here.")
                            .font(.reading(.body)).foregroundStyle(p.fg2)
                        instanceCard
                        handoffPoints
                        if let message {
                            Text(message).font(.body).foregroundStyle(p.fg1).padding(14).frame(maxWidth: .infinity, alignment: .leading)
                                .background(p.raised, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                                .accessibilityAddTraits(.isStaticText)
                        }
                        Button(busy ? "Opening qwerty.social…" : intent == .create ? "Continue to qwerty.social to create your account" : "Continue to qwerty.social to sign in") { Task { await signIn() } }
                            .buttonStyle(.glassProminent).controlSize(.large).disabled(busy)
                        if cancelled && !busy {
                            Button("Continue without an account") { model.finishOnboarding() }.buttonStyle(.glass).controlSize(.large)
                                .accessibilityLabel("Continue without an account")
                        }
                    case .interests:
                        heading("What do you like to read?")
                        FlowChips(items: allTopics, selected: $topics)
                        Button("Continue") { go(.instance) }.buttonStyle(.glassProminent).controlSize(.large).accessibilityLabel("Continue to your instance")
                    case .accounts:
                        heading("Accounts to follow")
                        Text("From Flipboard's federated accounts, picked for your interests. Follow whoever you like; you can change this any time.")
                            .font(.reading(.body)).foregroundStyle(p.fg2)
                        ForEach(suggestedPacks) { pack in FlipboardPackSection(pack: pack, picked: $picked) }
                        Button("Continue") { followPicked(); go(.appearance) }.buttonStyle(.glassProminent).controlSize(.large).accessibilityLabel("Continue to appearance")
                    case .appearance:
                        heading("Make it yours")
                        AppearanceView().frame(minHeight: 520)
                        Button("Continue") { go(.done) }.buttonStyle(.glassProminent).controlSize(.large).accessibilityLabel("Finish setting up")
                    case .done:
                        heading("You’re all set.")
                        if let signedInAs { Text("You’re signed in as \(signedInAs).").font(.reading(.body)).foregroundStyle(p.fg2) }
                        Button("Start reading") { model.finishOnboarding() }.buttonStyle(.glassProminent).controlSize(.large).accessibilityLabel("Start reading")
                        if signedIn {
                            Button("Sign out") { Task { await signOut() } }.buttonStyle(.glass).controlSize(.large).accessibilityLabel("Sign out of qwerty.social")
                        }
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
                // Skipping interests still has to go through the sign-in. Accounts only come after it.
                if step == .interests {
                    ToolbarItem(placement: .primaryAction) { Button("Set up later") { go(.instance) } }
                }
                if step == .accounts {
                    ToolbarItem(placement: .primaryAction) { Button("Set up later") { go(.appearance) } }
                }
            }
        }
    }

    private var suggestedPacks: [Flipboard.Pack] { Array(Flipboard.packs(for: topics).prefix(3)) }

    private func goBack() {
        message = nil
        switch step {
        case .welcome: break
        case .interests: go(.welcome)
        case .instance: go(intent == .create ? .interests : .welcome)
        case .accounts: go(.interests)
        // The accounts step is skipped when no pack matches the chosen interests.
        case .appearance: go(suggestedPacks.isEmpty ? .interests : .accounts)
        case .done: go(intent == .signIn ? .welcome : .appearance)
        }
    }

    /// Moves to a step and puts VoiceOver focus on its heading.
    private func go(_ next: Step) {
        step = next
        focusHeading()
    }

    private func focusHeading() {
        headingFocused = false
        Task { @MainActor in headingFocused = true }
    }

    private func heading(_ text: String) -> some View {
        Text(text).font(.largeTitle.bold()).foregroundStyle(p.fg1)
            .accessibilityAddTraits(.isHeader).accessibilityFocused($headingFocused)
    }

    @ViewBuilder private var welcomeButtons: some View {
        Button("Create account") { intent = .create; go(.interests) }.buttonStyle(.glassProminent)
            .accessibilityLabel("Create account")
        Button("Sign in") { intent = .signIn; go(.instance) }.buttonStyle(.glass)
            .accessibilityLabel("Sign in")
    }

    /// The one instance. There is no field for another server.
    private var instanceCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text(QwertyOAuth.instanceName).font(.headline).foregroundStyle(p.fg1)
                Text("Official").font(.caption.weight(.bold)).textCase(.uppercase).padding(.horizontal, 8).padding(.vertical, 3)
                    .background(p.accent.opacity(0.14), in: Capsule()).foregroundStyle(p.fg1)
            }
            Text("The main server for readers and writers, run by the qwerty. team.").font(.subheadline).foregroundStyle(p.fg2)
            Link("Read the qwerty.social rules", destination: QwertyOAuth.rulesURL).font(.subheadline.weight(.semibold))
                .frame(minHeight: 44, alignment: .leading)
        }
        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
        .background(p.raised.opacity(0.5), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .accessibilityElement(children: .contain)
    }

    private var handoffPoints: some View {
        let first = intent == .create
            ? ["You’ll create your account on qwerty.social. It is run by the qwerty. team.", "Then qwerty.social will ask you to allow qwerty. to read and write for you. If you finish creating the account and land on a sign-in page, sign in there and the same question follows."]
            : ["You’ll sign in on qwerty.social, which is where your account lives.", "Then qwerty.social will ask you to allow qwerty. to read and write for you."]
        return VStack(alignment: .leading, spacing: 8) {
            ForEach(first + ["qwerty. never sees your password. You can sign out here whenever you like."], id: \.self) { line in
                Text(line).font(.subheadline).foregroundStyle(p.fg2).fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func followPicked() {
        // Only people still on screen: picks made under interests the person has since changed are dropped.
        let shown = Set(suggestedPacks.flatMap { $0.members.prefix(FlipboardPackSection.preview) }.map { Flipboard.writer(handle: $0).id })
        for w in picked.values.sorted(by: { $0.handle < $1.handle }) where shown.contains(w.id) && !model.following.contains(w.id) { model.toggleFollow(w) }
    }

    private func signIn() async {
        guard !busy else { return }
        busy = true; message = nil; cancelled = false
        defer { busy = false }
        do {
            try await OAuthSession.signIn(using: webAuth)
        } catch let failure as OAuthFailure {
            cancelled = failure == .cancelled
            return fail(failure.message)
        } catch {
            return fail(OAuthFailure.server("Sign-in did not finish. Try again.").message)
        }
        signedIn = true
        signedInAs = await OAuthSession.currentAccount()?.handle
        AccessibilityNotification.Announcement(signedInAs.map { "You’re signed in as \($0)." } ?? "You’re signed in.").post()
        if intent == .signIn { go(.done) } else { go(suggestedPacks.isEmpty ? .appearance : .accounts) }
    }

    private func fail(_ text: String) {
        message = text
        AccessibilityNotification.Announcement(text).post()
    }

    private func signOut() async {
        await OAuthSession.signOut()
        signedIn = false; signedInAs = nil; message = nil; cancelled = false
        go(.welcome)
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
