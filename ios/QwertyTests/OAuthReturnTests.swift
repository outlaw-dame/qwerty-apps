import Foundation
import Testing
@testable import Qwerty

/// The sign-in sheet hands back an address, and checkReturn decides whether it may be used. These mirror the checks the web
/// page makes in pwa/tests/oauth-core.spec.js: only the registered https return address, the expected state, the right issuer,
/// and a code that is plain printable text. Anything else is refused before a request goes to /oauth/token.
struct OAuthReturnTests {
    static let state = "st4te-value_123"
    static let iss = "https%3A%2F%2Fqwerty.social"
    static let base = "https://qwerty.social/app/oauth/callback.html"

    private func check(_ address: String, state: String = OAuthReturnTests.state) throws -> String {
        try OAuthSession.checkReturn(URL(string: address)!, expectedState: state)
    }

    private func refused(_ address: String, state: String = OAuthReturnTests.state, sourceLocation: SourceLocation = #_sourceLocation) {
        #expect(throws: OAuthFailure.notChecked, sourceLocation: sourceLocation) { try check(address, state: state) }
    }

    @Test func aGoodReturnGivesTheCode() throws {
        #expect(try check("\(Self.base)?code=abc123&state=\(Self.state)&iss=\(Self.iss)") == "abc123")
        // Host case does not matter, the order of the parameters does not matter
        #expect(try check("https://QWERTY.social/app/oauth/callback.html?iss=\(Self.iss)&state=\(Self.state)&code=Zz9~.-_") == "Zz9~.-_")
    }

    @Test func onlyTheRegisteredAddressIsAccepted() {
        let q = "?code=abc&state=\(Self.state)&iss=\(Self.iss)"
        refused("http://qwerty.social/app/oauth/callback.html" + q)
        refused("qwerty://oauth/callback" + q)
        refused("https://evil.example/app/oauth/callback.html" + q)
        refused("https://qwerty.social.evil.example/app/oauth/callback.html" + q)
        refused("https://qwerty.social:8443/app/oauth/callback.html" + q)
        refused("https://user:pw@qwerty.social/app/oauth/callback.html" + q)
        refused("https://qwerty.social/app/Onboarding.dc.html" + q)
        refused("https://qwerty.social/app/oauth/callback.html/extra" + q)
        refused("https://qwerty.social/other" + q)
    }

    @Test func theStateAndIssuerMustBeExactlyRight() {
        refused("\(Self.base)?code=abc&state=other&iss=\(Self.iss)")
        refused("\(Self.base)?code=abc&iss=\(Self.iss)")
        refused("\(Self.base)?code=abc&state=\(Self.state)")
        refused("\(Self.base)?code=abc&state=\(Self.state)&iss=https%3A%2F%2Fevil.example")
        refused("\(Self.base)?code=abc&state=\(Self.state)&iss=https%3A%2F%2Fqwerty.social%2F")
        refused(Self.base)
    }

    @Test func aCodeMustBePlainAndShort() {
        let ok = "&state=\(Self.state)&iss=\(Self.iss)"
        refused("\(Self.base)?code=" + ok)
        refused("\(Self.base)?code=ab%20cd" + ok)
        refused("\(Self.base)?code=ab%0Acd" + ok)
        refused("\(Self.base)?code=caf%C3%A9" + ok)
        refused("\(Self.base)?code=" + String(repeating: "a", count: 513) + ok)
        #expect(throws: Never.self) { try check("\(Self.base)?code=" + String(repeating: "a", count: 512) + ok) }
    }

    @Test func errorAnswersAreTurnedIntoPlainWords() {
        let ok = "&state=\(Self.state)&iss=\(Self.iss)"
        #expect(throws: OAuthFailure.cancelled) { try check("\(Self.base)?error=access_denied" + ok) }
        #expect(throws: OAuthFailure.server("qwerty.social is busy right now. Try again in a moment.")) { try check("\(Self.base)?error=temporarily_unavailable" + ok) }
        #expect(throws: OAuthFailure.server("qwerty.social had a problem. Try again in a moment.")) { try check("\(Self.base)?error=server_error" + ok) }
        // Anything else the server says is not shown
        #expect(throws: OAuthFailure.server("Sign-in did not finish. Try again.")) { try check("\(Self.base)?error=boom&error_description=secret" + ok) }
        // An error with the wrong state or issuer is not trusted either
        refused("\(Self.base)?error=access_denied&state=other&iss=\(Self.iss)")
        refused("\(Self.base)?error=access_denied&state=\(Self.state)&iss=https%3A%2F%2Fevil.example")
        refused("\(Self.base)?error=access_denied&state=\(Self.state)")
    }
}
