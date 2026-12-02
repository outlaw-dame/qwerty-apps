import Testing
@testable import Qwerty

struct AppearanceTests {
    @Test func autoResolvesToDimOnDarkOS() {
        #expect(Palette.make(.init(mode: .auto), system: .dark).look == .dim)
    }
    @Test func purpleIsDefault() { #expect(Appearance().accent == .purple) }
}
