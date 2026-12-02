import SwiftUI

struct ActivityView: View {
    enum Seg: String, CaseIterable, Identifiable { case all = "All", mentions = "Mentions", subscribers = "Subscribers"; var id: String { rawValue } }
    @Environment(AppModel.self) private var model
    @Environment(\.palette) private var p
    @State private var seg: Seg = .all
    var body: some View {
        @Bindable var model = model
        SplitRoot(selection: $model.activitySelection, empty: "Nothing selected.") {
            List(selection: $model.activitySelection) {
                Picker("Show", selection: $seg) { ForEach(Seg.allCases) { Text($0.rawValue).tag($0) } }
                    .pickerStyle(.segmented).listRowBackground(Color.clear)
                NavigationLink { Text("Follow requests") } label: { Label("Follow requests · 3", systemImage: "person.badge.clock") }
                let held = HeldNotification.samples.filter { h in !model.heldAccepted.contains(h.id) && !model.heldDismissed.contains(h.id) && model.notificationPolicy.verdict(.mention, from: .init(youFollow: false, followsYou: false, newAccount: h.newAccount), privateMention: h.privateMention)?.level == .filter }
                if !held.isEmpty {
                    NavigationLink { FilteredNotificationsView() } label: { Label("Filtered notifications · \(held.count)", systemImage: "line.3.horizontal.decrease.circle") }
                }
                Section("Today") {
                    ForEach(Sample.notes.prefix(3)) { n in
                        let w = Sample.writer(n.author)
                        HStack(spacing: 12) {
                            Avatar(writer: w, size: 36)
                            Text("\(w.name) liked your note").foregroundStyle(p.fg1)
                        }
                        .tag(Route.note(n.id))
                    }
                }
            }
            .paper().navigationTitle("Activity")
            .toolbar {
                ToolbarItem(placement: .primaryAction) { Button("Mark all read", systemImage: "checkmark.circle") {} }
            }
        }
    }
}

struct CommunitiesView: View {
    var body: some View {
        NavigationStack { ContentUnavailableView("Communities", systemImage: "person.3", description: Text("Groups you've joined will gather here.")).paper().navigationTitle("Communities") }
    }
}

struct SearchView: View {
    @State private var q = ""
    @Environment(AppModel.self) private var model
    @State private var meaning: [Note] = []
    @State private var meaningNote = ""
    var body: some View {
        NavigationStack {
            List(Sample.writers.values.filter { q.isEmpty || $0.name.localizedCaseInsensitiveContains(q) || $0.handle.localizedCaseInsensitiveContains(q) }.sorted { $0.name < $1.name }) { w in
                NavigationLink(value: Route.writer(w.id)) { HStack(spacing: 12) { Avatar(writer: w, size: 40); VStack(alignment: .leading) { NameLine(writer: w); Text(w.handle).font(.caption.monospaced()).foregroundStyle(.secondary) } } }
            }
            .safeAreaInset(edge: .bottom) {
                if !meaning.isEmpty || !meaningNote.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Posts about “\(q)”").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
                        ForEach(meaning) { n in NavigationLink(value: Route.note(n.id)) { Text("\(Sample.writer(n.author).name): \(n.text)").lineLimit(2).frame(maxWidth: .infinity, alignment: .leading) } }
                        if !meaningNote.isEmpty { Text(meaningNote).font(.caption).foregroundStyle(.secondary) }
                    }
                    .padding().background(.regularMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous)).padding()
                }
            }
            .task(id: q) { await searchByMeaning() }
            .paper().navigationTitle("Explore")
            .searchable(text: $q, prompt: "People, tags and servers")
            .navigationDestination(for: Route.self) { $0.destination }
        }
    }
}

extension SearchView {
    /// Search by meaning (Settings → Intelligence): posts ranked by your provider's embeddings; without an embedding
    /// provider, the assistant suggests related words and the filter matcher finds them.
    func searchByMeaning() async {
        meaning = []; meaningNote = ""
        let ai = model.intelligence, query = q.trimmingCharacters(in: .whitespaces)
        guard query.count >= 3, ai.isOn(\.search) else { return }
        try? await Task.sleep(for: .milliseconds(650)); guard !Task.isCancelled else { return }
        let notes = Sample.notes.filter { $0.author != "lina" && !model.hides($0.author) }
        do {
            if let p = ai.embeddingProvider {
                let v = try await ai.embed([query] + notes.map(\.text)), q0 = v[0]
                let scored = zip(notes, v.dropFirst()).map { ($0, TopicIndex.dot(q0, $1)) }.sorted { $0.1 > $1.1 }
                let top = scored.first?.1 ?? 0
                meaning = scored.filter { $0.1 >= top - 0.12 }.prefix(6).map { $0.0 }; meaningNote = "By meaning, with \(ai.label(p, embeddings: true))."
            } else {
                let words = try await ai.suggestWords(topic: query, have: []) + [query]
                meaning = notes.filter { n in let tk = FilterMatcher.tokens(FilterMatcher.source(n)); return words.contains { FilterMatcher.matches($0, wholeWord: true, in: tk, tagsOnly: false) } }.prefix(6).map { $0 }
                meaningNote = "Related words: " + words.prefix(5).joined(separator: ", ")
            }
        } catch { if !Task.isCancelled { meaningNote = error.localizedDescription } }
    }
}

struct MeView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        @Bindable var model = model
        SplitRoot(selection: $model.profileSelection, empty: "") {
            ProfileView(writerID: "lina")
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        NavigationLink { AppearanceView() } label: { Label("Settings", systemImage: "gearshape") }
                    }
                }
        }
    }
}

struct AppearanceView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        @Bindable var model = model
        Form {
            Picker("Appearance", selection: $model.appearance.mode) {
                Text("Light").tag(Appearance.Mode.light); Text("Dim").tag(Appearance.Mode.dim)
                Text("Dark").tag(Appearance.Mode.dark); Text("Automatic").tag(Appearance.Mode.auto)
            }
            .pickerStyle(.inline)
            Section {
                Picker("Feed layout", selection: $model.feedLayout) {
                    ForEach(FeedLayout.allCases) { Text($0.label).tag($0) }
                }
            } footer: { Text("Newsfeed puts notes and long reads in one tab, with a Saved segment. Home + Read keeps them in two tabs.") }
            Section {
                NavigationLink { FiltersView() } label: { Label("Filters", systemImage: "line.3.horizontal.decrease") }
                NavigationLink { NotificationPolicyView() } label: { Label("Notifications from", systemImage: "bell.badge") }
            } footer: { Text("Keyword and topic filters for your feeds, conversations and notifications, and who can reach you.") }
            Section {
                NavigationLink { IntelligenceView() } label: { LabeledContent { Text(model.intelligence.prefs.on ? "On" : "Off") } label: { Label("Intelligence", systemImage: "sparkles") } }
            } footer: { Text("Translation, and an AI assistant with your own key.") }
            Section("Accent") {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 4), spacing: 16) {
                    ForEach(Accent.allCases) { a in
                        Button { model.appearance.accent = a } label: {
                            VStack(spacing: 6) {
                                Circle().fill(Color(hex: a.light.0)).frame(width: 36, height: 36)
                                    .overlay { if model.appearance.accent == a { Image(systemName: "checkmark").foregroundStyle(Color(hex: a.light.1)) } }
                                Text(a.label).font(.caption)
                            }
                        }
                        .buttonStyle(.plain).accessibilityLabel(a.label)
                    }
                }
                .padding(.vertical, 8)
            }
            Section {
                Picker("Post replies", selection: $model.threadStyle) {
                    ForEach(ThreadStyle.allCases) { s in VStack(alignment: .leading) { Text(s.label); Text(s.detail).font(.caption).foregroundStyle(.secondary) }.tag(s) }
                }
                Picker("Article responses", selection: $model.responseStyle) {
                    ForEach(ThreadStyle.allCases) { Text($0.label).tag($0) }
                }
            } header: { Text("Threads") } footer: { Text("Cards for posts and Footnote for responses are the defaults. The others are kept for comparison.") }
            Section { Button("Replay onboarding") { model.onboarded = false } }
        }
        .navigationTitle("Appearance")
        .onChange(of: model.appearance) { _, a in a.save() }
    }
}
