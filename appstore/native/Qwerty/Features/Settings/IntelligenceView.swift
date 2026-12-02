import SwiftUI

/// Settings → Intelligence: translator, AI assistant (bring your own key), end-to-end encrypted keys, models, features.
struct IntelligenceView: View {
    @Environment(AppModel.self) private var model
    @State private var recoveryKey = ""       // shown once while setting up or re-keying
    @State private var unlockKey = ""
    @State private var vaultMessage = ""
    @State private var trKey = ""
    @State private var trURL = ""
    @State private var trMessage: (ok: Bool, text: String)?
    @State private var confirmDelete = false
    private static let langs: [(String, String)] = [("es", "Español"), ("fr", "Français"), ("de", "Deutsch"), ("pt", "Português"), ("ja", "日本語"), ("en", "English")]

    var body: some View {
        @Bindable var ai = model.intelligence
        Form {
            Section {
                Picker("Translate with", selection: $ai.prefs.tr) {
                    Text("qwerty.").tag(Translator.qwerty)
                    Text("DeepL").tag(Translator.deepl)
                    Text("LibreTranslate").tag(Translator.libre)
                    if ai.prefs.on && ai.chatProvider != nil { Text("Your AI assistant").tag(Translator.ai) }
                }
                .pickerStyle(.inline).labelsHidden()
                Picker("Translate into", selection: Binding(get: { model.translateTo ?? "" }, set: { model.translateTo = $0.isEmpty ? nil : $0 })) {
                    Text("Ask each time").tag("")
                    ForEach(Self.langs, id: \.0) { Text($0.1).tag($0.0) }
                }
            } header: { Text("Translation") } footer: { Text("DeepL or LibreTranslate stays your translator even when the AI assistant is on.") }
            if (ai.prefs.tr == .deepl || ai.prefs.tr == .libre), ai.vault == .open {
                Section {
                    if ai.prefs.tr == .libre { TextField("Server address", text: $trURL, prompt: Text(ai.translatorConfig(.libre)?.url ?? "https://libretranslate.com")).textContentType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled() }
                    SecureField("API key", text: $trKey, prompt: Text(ai.translatorConfig(ai.prefs.tr)?.key.map { "Saved · ends in \($0.suffix(4))" } ?? (ai.prefs.tr == .deepl ? "DeepL API key (Free keys end in :fx)" : "API key, if your server needs one")))
                    Button("Save and test") { Task { let r = await ai.saveTranslator(ai.prefs.tr, key: trKey, url: trURL); trMessage = (r.ok, r.message); if r.ok || !r.message.contains("accept") { trKey = ""; trURL = "" } } }
                    if let m = trMessage { Text(m.text).font(.footnote).foregroundStyle(m.ok ? .green : .red) }
                } footer: { Text(ai.prefs.tr == .deepl ? "Get a key at deepl.com/your-account/keys." : "Open source (AGPL). Use libretranslate.com or your own server.") }
            }
            Section {
                Toggle(isOn: $ai.prefs.on) { Label { VStack(alignment: .leading, spacing: 2) { Text("Use an AI assistant"); Text("With your own key from a provider you choose. qwerty. doesn’t run it, see your requests or pay for it.").font(.footnote).foregroundStyle(.secondary) } } icon: { Image(systemName: "sparkles") } }
                    .onChange(of: ai.prefs.on) { _, on in if !on && ai.prefs.tr == .ai { ai.prefs.tr = .qwerty } }
            } header: { Text("AI assistant") }
            if ai.prefs.on || ai.prefs.tr == .deepl || ai.prefs.tr == .libre { vaultSection(ai) }
            if ai.prefs.on && ai.vault == .open && recoveryKey.isEmpty {
                Section("Providers") {
                    ForEach(AIProvider.allCases) { p in
                        NavigationLink { ProviderView(provider: p) } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(p.name)
                                Text(status(ai, p)).font(.footnote).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
                let chats = AIProvider.allCases.filter { ai.ready($0) }, embs = AIProvider.allCases.filter { ai.ready($0, embeddings: true) }
                Section("Assistant model") {
                    if chats.isEmpty { Text("Add a key above to choose a model.").foregroundStyle(.secondary) }
                    else { Picker("Model", selection: $ai.prefs.chat) { ForEach(chats) { p in Text(ai.label(p)).tag(p.rawValue) } }.pickerStyle(.inline).labelsHidden() }
                }
                Section {
                    Picker("Embeddings", selection: $ai.prefs.emb) {
                        Text("On this device").tag("device")
                        ForEach(embs) { p in Text(ai.label(p, embeddings: true)).tag(p.rawValue) }
                    }
                    .pickerStyle(.inline).labelsHidden()
                } header: { Text("Embeddings") } footer: { Text("Used by topic filters and search by meaning. On this device: Apple’s built-in model, free and private, English only. A provider’s model understands more languages; the post text you filter or search is sent to it.") }
                Section("Use it for") {
                    Toggle("Summaries", isOn: $ai.prefs.feat.summarize)
                    Toggle("Writing help", isOn: $ai.prefs.feat.write)
                    Toggle("Search by meaning", isOn: $ai.prefs.feat.search)
                    Toggle("Moderation and curation", isOn: $ai.prefs.feat.mod)
                }
            }
            Section {
                Text("When you use a feature, only what it needs (the post, your draft or your search) goes from your device straight to the provider you chose, under their terms. qwerty. never sees your keys or those requests. AI can get things wrong; check what it gives you.").font(.footnote).foregroundStyle(.secondary)
            } header: { Text("What’s shared") }
        }
        .navigationTitle("Intelligence")
        .onChange(of: ai.prefs.emb) { _, _ in model.refreshTopicSource() }
        .confirmationDialog("Delete your saved keys on every device?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete keys", role: .destructive) { ai.deleteAll(); model.refreshTopicSource(); model.showToast("Saved keys deleted.") }
        } message: { Text("Features that use them stop until you add keys again.") }
    }

    private func status(_ ai: Intelligence, _ p: AIProvider) -> String {
        if ai.ready(p) { return "Ready · \(ai.config(p)?.model ?? "")" }
        if ai.ready(p, embeddings: true) { return "Embeddings · \(ai.config(p)?.embedModel ?? p.embedDefault ?? "")" }
        if ai.config(p) != nil { return "Pick a model" }
        return p.embedOnly ? "Embeddings only" : "Not set up"
    }

    @ViewBuilder private func vaultSection(_ ai: Intelligence) -> some View {
        if !recoveryKey.isEmpty {
            Section {
                Text(recoveryKey).font(.title3.monospaced().weight(.semibold)).textSelection(.enabled).accessibilityLabel("Recovery key \(recoveryKey)")
                Button("Copy", systemImage: "doc.on.doc") { UIPasteboard.general.string = recoveryKey; model.showToast("Recovery key copied.") }
                Button("I’ve saved it") {
                    do { try ai.confirm(recoveryKey: recoveryKey); recoveryKey = ""; model.showToast("Your keys are encrypted and will sync to your devices.") }
                    catch { vaultMessage = error.localizedDescription }
                }
                .bold()
            } header: { Text("Your recovery key") } footer: { Text("Keep it in a password manager. Another device needs it to open your keys, and nobody at qwerty. can recover it for you.") }
        } else {
            switch ai.vault {
            case .none:
                Section {
                    Button("Set up") { recoveryKey = ai.newRecoveryKey() }
                } header: { Text("Your keys") } footer: { Text("Keys are locked on this device with a recovery key that only you have, then synced to your account so your other devices can use them. qwerty. can’t read them.") }
            case .locked:
                Section {
                    TextField("Recovery key", text: $unlockKey, prompt: Text("XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX")).textInputAutocapitalization(.characters).autocorrectionDisabled().font(.body.monospaced())
                    Button("Unlock") { do { try ai.unlock(recoveryKey: unlockKey); unlockKey = ""; vaultMessage = ""; model.refreshTopicSource() } catch { vaultMessage = error.localizedDescription } }
                    Button("Start over", role: .destructive) { confirmDelete = true }
                    if !vaultMessage.isEmpty { Text(vaultMessage).font(.footnote).foregroundStyle(.red) }
                } header: { Text("Unlock your keys") } footer: { Text("Enter the recovery key you saved when you set this up.") }
            case .open:
                Section {
                    LabeledContent("Encrypted and synced") { Image(systemName: "lock.fill").foregroundStyle(.green) }
                    Button("New recovery key") { recoveryKey = ai.newRecoveryKey() }
                    Button("Lock on this device") { ai.lock(); model.refreshTopicSource(); model.showToast("Locked. Unlock with your recovery key.") }
                    Button("Delete saved keys", role: .destructive) { confirmDelete = true }
                } header: { Text("Your keys") } footer: { Text("Only your recovery key opens them.") }
            }
        }
    }
}

/// One provider: key (and account or server), test, models.
struct ProviderView: View {
    let provider: AIProvider
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var key = ""
    @State private var account = ""
    @State private var url = ""
    @State private var message: (ok: Bool, text: String)?
    @State private var busy = false
    @State private var manualModel = ""

    var body: some View {
        let ai = model.intelligence, c = ai.config(provider), m = ai.models[provider]
        Form {
            Section {
                if provider.needsKey { SecureField("API key", text: $key, prompt: Text(c?.key.map { "Saved · ends in \($0.suffix(4))" } ?? provider.keyHint)).textContentType(.password) }
                if provider.needsAccount { TextField("Account ID", text: $account, prompt: Text(c?.account ?? "From the Workers AI page")).autocorrectionDisabled().textInputAutocapitalization(.never) }
                if provider.takesURL { TextField("Server address", text: $url, prompt: Text(c?.url ?? provider.base)).textContentType(.URL).autocorrectionDisabled().textInputAutocapitalization(.never) }
                Button(busy ? "Testing…" : "Save and test") {
                    busy = true
                    Task { let r = await ai.save(provider, key: key, account: account, url: url); message = (r.ok, r.message); busy = false; if ai.config(provider)?.key != nil { key = "" } }
                }
                .disabled(busy)
                if let message { Text(message.text).font(.footnote).foregroundStyle(message.ok ? .green : .red) }
            } footer: { Text([provider.note, "Get a key at \(provider.site). Usage is billed by \(provider.name) to you."].compactMap { $0 }.joined(separator: " ")) }
            if let c {
                if !provider.embedOnly {
                    Section("Model") {
                        if let m, !m.chat.isEmpty {
                            Picker("Model", selection: Binding(get: { c.model ?? "" }, set: { ai.setModel(provider, chat: $0) })) { ForEach(m.chat, id: \.self) { Text($0).tag($0) } }.pickerStyle(.inline).labelsHidden()
                        } else {
                            TextField("Model name", text: $manualModel, prompt: Text(c.model ?? "Model name")).autocorrectionDisabled().textInputAutocapitalization(.never)
                                .onSubmit { if !manualModel.isEmpty { ai.setModel(provider, chat: manualModel); manualModel = "" } }
                        }
                    }
                }
                if provider.hasEmbeddings, let m, !m.embed.isEmpty {
                    Section("Embedding model") {
                        Picker("Embedding model", selection: Binding(get: { c.embedModel ?? "" }, set: { ai.setModel(provider, embed: $0) })) { ForEach(m.embed, id: \.self) { Text($0).tag($0) } }.pickerStyle(.inline).labelsHidden()
                    }
                }
                Section { Button("Remove key", role: .destructive) { ai.remove(provider); model.refreshTopicSource(); model.showToast("Key removed."); dismiss() } }
            }
        }
        .navigationTitle(provider.name)
        .task { if ai.config(provider) != nil, ai.models[provider] == nil, let c = ai.config(provider) { ai.models[provider] = try? await AIClient.models(provider, c) } }
    }
}

/// Settings → Notifications from.
struct NotificationPolicyView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        @Bindable var model = model
        Form {
            ForEach(NotificationPolicy.Group.allCases) { g in
                Section {
                    Picker(g.label, selection: Binding(get: { model.notificationPolicy[g] }, set: { model.notificationPolicy[g] = $0 })) {
                        ForEach(NotificationPolicy.Level.allCases) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.segmented)
                } header: { Text(g.label) } footer: { if let d = g.detail { Text(d) } }
            }
            Section { } footer: { Text("Filter holds them in Filtered notifications for you to look at. Drop throws them away. New accounts, private mentions, limited and automated accounts only count when you don’t follow them. Payments and posts from people you subscribe to always get through.") }
        }
        .navigationTitle("Notifications from")
    }
}
