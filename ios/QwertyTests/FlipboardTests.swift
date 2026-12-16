import Foundation
import Testing
@testable import Qwerty

/// The bundled catalog is generated from the PWA (ios/tools/export-flipboard.mjs). The counts here
/// are the same ones pwa/tests/ios-flipboard.spec.js checks against the PWA source.
struct FlipboardTests {
    @Test func catalogLoads() {
        let c = Flipboard.catalog
        #expect(c.accounts.count == 7)
        #expect(c.creators.filter { $0.id.hasPrefix("fbx_") }.count == 174)
        #expect(c.packs.count == 34)
        #expect(c.magazineHandles.count == 6)
    }

    @Test func magazinesJoinTheSamplePeople() {
        let m = Sample.writers["fbfedi"]
        #expect(m?.magazine == true)
        #expect(m?.curator == "fbmike")
        #expect(Sample.writers["fbmike"]?.magazine == false)
        #expect(Sample.writers.values.filter { $0.curator == "fbmike" }.count == 1)
    }

    @Test func memberLookupPrefersTheAccountThenTheCreatorThenTheHandle() {
        #expect(Flipboard.writer(handle: "@following-the-fediverse-mike@flipboard.com").id == "fbfedi")
        #expect(Flipboard.writer(handle: "@NewYorker@flipboard.com").id == "fbx_newyorker")
        let unknown = Flipboard.writer(handle: "@some_new-person@flipboard.com")
        #expect(unknown.name == "some new person")
        #expect(!unknown.magazine)
    }

    @Test func initialsAvatarsNeedNoNetwork() {
        let w = Flipboard.writer(handle: "@NewYorker@flipboard.com")
        #expect(w.avatar == nil)
        #expect(w.initialsStyle?.text == "NY")
    }

    @Test func packsFollowTheChosenTopics() {
        #expect(Flipboard.packs(for: []).isEmpty)
        #expect(Flipboard.packs(for: ["books"]).contains { $0.id == "fb_books" })
        #expect(!Flipboard.packs(for: ["Food"]).contains { $0.id == "fb_books" })
    }

    @Test func decodeRejectsGarbage() {
        #expect(Flipboard.decode(Data("{}".utf8)) == nil)
    }
}
