import SwiftUI

/// Settings → Filters: keyword filters (Mastodon's model, sync with the server) and topic filters (on the device).
struct FiltersView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        @Bindable var model = model
        Form {
            Section {
                ForEach(model.filters) { f in
                    NavigationLink { FilterEditor(filter: f) } label: {
                        Label {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(f.title)
                                Text(f.summary + (f.isTopic && model.topicIndex.state != .ready ? " · needs topic filters on" : "")).font(.footnote).foregroundStyle(.secondary)
                            }
                        } icon: { Image(systemName: f.isTopic ? "sparkles" : f.pack != nil ? "square.stack.3d.up" : f.isLater ? "clock" : "line.3.horizontal.decrease") }
                    }
                    .swipeActions(edge: .leading) {
                        if f.isExpired { Button("Renew", systemImage: "arrow.clockwise") { renew(f) }.tint(.blue) }
                    }
                }
                .onDelete { model.filters.remove(atOffsets: $0) }
                NavigationLink { FilterEditor(filter: ContentFilter(title: "", keywords: [.init(keyword: "")])) } label: { Label("Add keyword filter", systemImage: "plus") }
                NavigationLink { FilterEditor(filter: ContentFilter(title: "", topic: "")) } label: { Label("Add topic filter", systemImage: "plus") }
            } footer: {
                Text("Keyword filters work like Mastodon’s and sync with your server, so other apps use them too. Matching ignores case and accents and catches plurals, hashtags (“local news” matches #localnews) and swapped look-alike letters or numbers (sp0ilers).")
            }
            if model.filters.contains(where: \.isExpired) {
                Section("Expired") {
                    ForEach(model.filters.filter(\.isExpired)) { f in
                        LabeledContent(f.title) { Button("Renew") { renew(f) } }
                    }
                }
            }
            Section {
                ForEach(FilterPack.all) { p in
                    let on = model.filters.contains { $0.pack == p.id }
                    HStack(spacing: 12) {
                        Avatar(writer: Sample.writer(p.by), size: 36)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(p.title)
                            Text("\(Sample.writer(p.by).name) · \(p.words.count) words · updated \(p.updated)").font(.footnote).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Button(on ? "Subscribed" : "Subscribe") {
                            if on { model.filters.removeAll { $0.pack == p.id }; model.showToast("Unsubscribed from “\(p.title)”.") }
                            else { model.filters.append(ContentFilter(subscribing: p)); model.showToast("Subscribed. You’ll get \(Sample.writer(p.by).name)’s updates.") }
                        }
                        .buttonStyle(.bordered).buttonBorderShape(.capsule)
                    }
                }
            } header: { Text("Filter packs") } footer: { Text("Word lists that writers and communities keep up to date. Subscribe and your filters follow their updates.") }
            Section {
                Toggle(model.topicIndex.remoteName.map { "Topic filters with \($0)" } ?? "Topic filters on this device", isOn: $model.topicsOn)
            } footer: { Text(topicFooter) }
        }
        .navigationTitle("Filters")
    }
    private func renew(_ f: ContentFilter) {
        guard let i = model.filters.firstIndex(where: { $0.id == f.id }) else { return }
        model.filters[i].renew(); model.showToast("Renewed “\(f.title)”.")
    }
    private var topicFooter: String {
        if let n = model.topicIndex.remoteName { return model.topicIndex.state == .ready ? "On. Using \(n) embeddings." : "Uses \(n) from Settings → Intelligence: post text is sent to \(n) to compare with your topics." }
        switch model.topicIndex.state {
        case .off: "Matches topics with Apple’s on-device language model. Posts and topics never leave this device. English only."
        case .loading: "Reading your feed on this device…"
        case .ready: "On. Topics are matched on this device."
        case .unavailable: "The on-device English model isn’t available on this device."
        }
    }
}

struct FilterEditor: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State var filter: ContentFilter
    @State private var related = ""
    @State private var ends: FilterDuration = .forever
    @State private var startLater = false
    @State private var suggesting = false
    private var isNew: Bool { !model.filters.contains { $0.id == filter.id } }

    var body: some View {
        Form {
            Section {
                TextField("Name", text: $filter.title)
                if filter.isTopic {
                    TextField("About", text: Binding(get: { filter.topic ?? "" }, set: { filter.topic = $0 }))
                    TextField("Related words, separated by commas", text: $related)
                }
            } footer: {
                if filter.isTopic { Text("Describe the topic in a few words. Related words sharpen it: posts don’t need to contain them.") }
            }
            if let pk = filter.pack.flatMap({ id in FilterPack.all.first { $0.id == id } }) {
                Section {
                    ForEach(pk.words, id: \.self) { w in Toggle(w, isOn: Binding(get: { !filter.off.contains(w) }, set: { if $0 { filter.off.remove(w) } else { filter.off.insert(w) } })) }
                } header: { Text("From \(Sample.writer(pk.by).name)") } footer: { Text("Updated \(pk.updated). New words arrive when they update the pack; turn a word off to leave it out.") }
            } else if !filter.isTopic {
                Section {
                    ForEach($filter.keywords) { $k in
                        HStack {
                            TextField("Word or phrase", text: $k.keyword).textInputAutocapitalization(.never)
                            Toggle("Whole word", isOn: $k.wholeWord).fixedSize()
                        }
                    }
                    .onDelete { filter.keywords.remove(atOffsets: $0) }
                    Button("Add keyword", systemImage: "plus") { filter.keywords.append(.init(keyword: "")) }
                } header: { Text("Keywords") } footer: {
                    Text("Start with # to match only that hashtag. Whole word: “art” won’t match “start”; plurals and #tags still match.")
                }
                if !filter.aiWords.isEmpty {
                    Section("Also matches") {
                        ForEach(filter.aiWords, id: \.self) { w in Toggle(w, isOn: Binding(get: { !filter.off.contains(w) }, set: { if $0 { filter.off.remove(w) } else { filter.off.insert(w) } })) }
                    }
                }
                if !filter.statuses.isEmpty {
                    Section {
                        ForEach(filter.statuses, id: \.self) { id in Text(Sample.note(id).map { "\(Sample.writer($0.author).name): \($0.text)" } ?? "A post").lineLimit(2) }
                            .onDelete { filter.statuses.remove(atOffsets: $0) }
                    } header: { Text("Posts") } footer: { Text("Added with Filter this post. They’re filtered whatever they say.") }
                }
            } else {
                Section("How close") {
                    Picker("Strength", selection: $filter.strength) {
                        Text("Broad").tag(ContentFilter.Strength.broad)
                        Text("Strict").tag(ContentFilter.Strength.strict)
                    }
                    .pickerStyle(.segmented)
                }
            }
            if model.intelligence.isOn(\.mod) && filter.pack == nil {
                Section {
                    Button(suggesting ? "Asking…" : filter.isTopic ? "Suggest related words" : "Suggest more words", systemImage: "sparkles") {
                        suggesting = true
                        Task {
                            do {
                                let have = filter.isTopic ? filter.related + relatedList : filter.matchWords.map(\.word)
                                let add = try await model.intelligence.suggestWords(topic: filter.topic ?? filter.title, have: have)
                                if filter.isTopic { related = (relatedList + add).joined(separator: ", ") } else { filter.aiWords += add }
                                model.showToast(add.isEmpty ? "No new words to add." : "Added \(add.count) \(add.count == 1 ? "word" : "words").")
                            } catch { model.showToast(error.localizedDescription) }
                            suggesting = false
                        }
                    }
                    .disabled(suggesting)
                }
            }
            Section("When a post matches") {
                Picker("Action", selection: $filter.action) {
                    Text("Warn").tag(ContentFilter.Action.warn)
                    Text("Hide").tag(ContentFilter.Action.hide)
                    Text("Blur media").tag(ContentFilter.Action.blur)
                }
                .pickerStyle(.inline).labelsHidden()
            }
            Section("Applies in") {
                ForEach(FilterContext.allCases) { c in
                    Toggle(c.label, isOn: Binding(get: { filter.context.contains(c) }, set: { if $0 { filter.context.insert(c) } else { filter.context.remove(c) } }))
                }
            }
            Section {
                if !filter.isTopic { Toggle("Hashtags only", isOn: $filter.tagsOnly) }
                Toggle("Not for people I follow", isOn: $filter.exceptFollowing)
                Toggle("Start later", isOn: $startLater)
                if startLater { DatePicker("Starts", selection: Binding(get: { filter.startsAt ?? .now.addingTimeInterval(86400) }, set: { filter.startsAt = $0 }), in: Date.now..., displayedComponents: [.date, .hourAndMinute]) }
                Picker("Duration", selection: $ends) { ForEach(FilterDuration.allCases) { Text($0.label).tag($0) } }
                if filter.isExpired { Text("Expired \(filter.expiresAt!.formatted(date: .abbreviated, time: .shortened)). Pick a duration to turn it back on.").font(.footnote).foregroundStyle(.secondary) }
                if !isNew { Toggle("Filter on", isOn: Binding(get: { !filter.paused }, set: { filter.paused = !$0 })) }
            }
            Section("Right now") { Text(preview).font(.subheadline).foregroundStyle(.secondary) }
            if !isNew {
                Section { Button("Delete filter", role: .destructive) { model.filters.removeAll { $0.id == filter.id }; dismiss() } }
            }
        }
        .navigationTitle(isNew ? (filter.isTopic ? "New topic filter" : "New filter") : "Edit filter")
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Save", action: save).disabled(!valid) } }
        .onAppear { related = filter.related.joined(separator: ", "); ends = filter.duration ?? (filter.expiresAt == nil ? .forever : .day); startLater = filter.startsAt != nil }
    }

    private var relatedList: [String] { related.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } }
    private var valid: Bool {
        guard !filter.context.isEmpty else { return false }
        if filter.isTopic { return !(filter.topic ?? "").trimmingCharacters(in: .whitespaces).isEmpty }
        return filter.pack != nil || !filter.statuses.isEmpty || filter.keywords.contains { !$0.keyword.trimmingCharacters(in: .whitespaces).isEmpty }
    }
    /// How many posts the filter catches now (topic filters: as last saved).
    private var preview: String {
        if filter.isTopic && model.topicIndex.state != .ready { return "Turn on topic filters to see which posts this catches." }
        let n = Sample.notes.filter { note in
            guard note.author != "lina" else { return false }
            if filter.isTopic { return model.topicIndex.hit(filter, note.id) != nil }
            let tk = FilterMatcher.tokens(FilterMatcher.source(note))
            return filter.statuses.contains(note.id) || filter.matchWords.contains { FilterMatcher.matches($0.word, wholeWord: $0.whole, in: tk, tagsOnly: filter.tagsOnly) }
        }.count
        let verb = ["warn": "cover", "hide": "hide", "blur": "blur media in"][filter.action.rawValue] ?? "cover"
        return n == 0 ? "Nothing in your feeds matches right now." : "Would \(verb) \(n) \(n == 1 ? "post" : "posts") in your feeds now."
    }
    private func save() {
        let wasNew = isNew
        var f = filter
        f.keywords = f.keywords.filter { !$0.keyword.trimmingCharacters(in: .whitespaces).isEmpty }
        f.related = relatedList
        f.title = f.title.trimmingCharacters(in: .whitespaces)
        if f.title.isEmpty { f.title = f.isTopic ? (f.topic ?? "").capitalized : (f.keywords.first?.keyword ?? "") }
        if !startLater { f.startsAt = nil } else if f.startsAt == nil { f.startsAt = .now.addingTimeInterval(86400) }
        if ends != f.duration || f.isExpired || startLater { if ends == .forever { f.duration = .forever; f.expiresAt = nil } else { f.setDuration(ends) } }
        if let i = model.filters.firstIndex(where: { $0.id == f.id }) { model.filters[i] = f } else { model.filters.append(f) }
        if f.isTopic { model.topicIndex.rescore(model.filters) }
        model.showToast(wasNew ? "Filter added." : "Filter saved.")
        dismiss()
    }
}
