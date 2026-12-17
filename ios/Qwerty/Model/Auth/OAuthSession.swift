import Foundation
import AuthenticationServices
import CryptoKit
import Security
import SwiftUI

/// Sign in with qwerty.social: OAuth 2 authorization code with PKCE (S256), the same hand-off the web page does.
/// qwerty.social is the only server. The app is a public client, so there is no secret and no app registration call:
/// the client_id is the address of the hosted client document (pwa/oauth/client.json), which the server fetches.
///
/// redirect_uri is the https address https://qwerty.social/app/oauth/callback.html, taken by the sign-in sheet through
/// `Callback.https(host:path:)` (iOS 17.4 and later; the app needs iOS 26, so there is no custom-scheme fallback). Emissary
/// matches it exactly, and the hosted document lists it. Unlike a custom scheme, no other app can claim it: iOS only hands
/// it to this app when https://qwerty.social/.well-known/apple-app-site-association names the app (see
/// pwa/deploy/README.md) and the app has the webcredentials:qwerty.social entitlement. Until that file is live, sign-in
/// does not come back to the app. The qwerty:// scheme in Info.plist is still used for links inside the app, not here.
///
/// The browser session is the shared one (`.shared`) on purpose, so signing in to qwerty.social here reuses the Safari
/// login and a person who is already signed in goes straight to the consent screen. Switch to `.ephemeral` if the app
/// should never see or leave a qwerty.social cookie.
enum QwertyOAuth {
    static let instance = URL(string: "https://qwerty.social")!
    static let instanceName = "qwerty.social"
    /// RFC 9207: the server puts its own address in `iss` on the way back, and it has to be exactly this.
    static let issuer = "https://qwerty.social"
    static let rulesURL = URL(string: "https://qwerty.social/about")!
    static let scope = "read write"
    /// One place for the client id. Same value as QWERTY_CONFIG.appClientId in pwa/live-core.js.
    static let clientID = "https://qwerty.social/app/oauth/client.json"
    /// Same as QWERTY_CONFIG.redirectUris in pwa/live-core.js and redirect_uris in pwa/oauth/client.json.
    static let callbackHost = "qwerty.social"
    static let callbackPath = "/app/oauth/callback.html"
    static let redirectURI = "https://qwerty.social/app/oauth/callback.html"
    static let tokenTimeout: TimeInterval = 15
    static let revokeTimeout: TimeInterval = 5
}

/// What can go wrong, with the words the person sees. The cancelled and not-checked texts match the web page.
enum OAuthFailure: Error, Equatable {
    case cancelled
    case notChecked
    case unreachable
    case server(String)

    var message: String {
        switch self {
        case .cancelled: return "Sign-in was cancelled. Nothing was changed."
        case .notChecked: return "That sign-in could not be checked, so it was not used. Try again."
        case .unreachable: return "Could not reach the server, or it took too long."
        case .server(let text): return text
        }
    }
}

struct OAuthAccount: Equatable {
    let handle: String
}

/// PKCE and state values. Random bytes come from SecRandomCopyBytes, the challenge is SHA-256 of the verifier.
enum PKCE {
    static func randomURLSafe(bytes count: Int) throws -> String {
        var bytes = [UInt8](repeating: 0, count: count)
        guard SecRandomCopyBytes(kSecRandomDefault, count, &bytes) == errSecSuccess else { throw OAuthFailure.server("This device could not make a safe sign-in. Try again.") }
        return base64URL(Data(bytes))
    }
    static func challenge(for verifier: String) -> String {
        base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
    }
    static func base64URL(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}

/// The access token lives in the Keychain, on this device only and only while it is unlocked. It is never written to
/// UserDefaults, a file or a log. The refresh token the server also sends is dropped on purpose: the token lasts an hour,
/// and when it runs out the person signs in again.
enum TokenStore {
    private static let service = "social.qwerty.oauth", account = "https://qwerty.social"
    private static var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account, kSecAttrSynchronizable as String: false]
    }
    @discardableResult
    static func save(_ token: String) -> Bool {
        SecItemDelete(query as CFDictionary)
        var q = query
        q[kSecValueData as String] = Data(token.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
    static func load() -> String? {
        var q = query
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
    static func clear() { SecItemDelete(query as CFDictionary) }
}

/// Requests to qwerty.social never follow a redirect, so a code or token is only ever sent to the address built here.
private final class NoRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

enum OAuthSession {
    private static let http: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.httpCookieStorage = nil
        c.urlCache = nil
        c.waitsForConnectivity = false
        return URLSession(configuration: c)
    }()
    private static let noRedirects = NoRedirects()

    static var isSignedIn: Bool { TokenStore.load() != nil }

    // MARK: sign in

    /// Opens qwerty.social in the system sign-in sheet, checks what comes back, trades the code for a token and keeps
    /// the token in the Keychain. The verifier and state only exist inside this call, so a return can be used once.
    @MainActor
    static func signIn(using webAuth: WebAuthenticationSession) async throws {
        let verifier = try PKCE.randomURLSafe(bytes: 32)
        let state = try PKCE.randomURLSafe(bytes: 16)
        var comps = URLComponents(url: QwertyOAuth.instance.appendingPathComponent("oauth/authorize"), resolvingAgainstBaseURL: false)
        comps?.queryItems = [
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "client_id", value: QwertyOAuth.clientID),
            URLQueryItem(name: "redirect_uri", value: QwertyOAuth.redirectURI),
            URLQueryItem(name: "scope", value: QwertyOAuth.scope),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "code_challenge", value: PKCE.challenge(for: verifier)),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
        ]
        guard let authorize = comps?.url else { throw OAuthFailure.notChecked }

        let returned: URL
        do {
            // .shared on purpose: single sign-on with Safari (see the note at the top of this file).
            returned = try await webAuth.authenticate(using: authorize, callback: .https(host: QwertyOAuth.callbackHost, path: QwertyOAuth.callbackPath), preferredBrowserSession: .shared, additionalHeaderFields: [:])
        } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin {
            throw OAuthFailure.cancelled
        } catch is CancellationError {
            throw OAuthFailure.cancelled
        } catch {
            throw OAuthFailure.server("Sign-in did not finish. Try again.")
        }

        let code = try checkReturn(returned, expectedState: state)
        let token = try await exchange(code: code, verifier: verifier)
        guard TokenStore.save(token) else { throw OAuthFailure.server("This device could not keep the sign-in. Try again.") }
    }

    /// Checks the address the sheet came back with. Anything that is not exactly what was asked for is refused, and then
    /// nothing is sent to /oauth/token.
    static func checkReturn(_ url: URL, expectedState: String) throws -> String {
        guard url.scheme?.lowercased() == "https", url.host?.lowercased() == QwertyOAuth.callbackHost, url.port == nil,
              url.user == nil, url.password == nil, url.path == QwertyOAuth.callbackPath,
              let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else { throw OAuthFailure.notChecked }
        func value(_ name: String) -> String? { items.first { $0.name == name }?.value }
        guard let got = value("state"), got == expectedState, value("iss") == QwertyOAuth.issuer else { throw OAuthFailure.notChecked }
        if let error = value("error") {
            switch error {
            case "access_denied": throw OAuthFailure.cancelled
            case "temporarily_unavailable": throw OAuthFailure.server("qwerty.social is busy right now. Try again in a moment.")
            case "server_error": throw OAuthFailure.server("qwerty.social had a problem. Try again in a moment.")
            default: throw OAuthFailure.server("Sign-in did not finish. Try again.")
            }
        }
        guard let code = value("code"), !code.isEmpty, code.utf8.count <= 512, code.utf8.allSatisfy({ $0 >= 0x21 && $0 <= 0x7E }) else { throw OAuthFailure.notChecked }
        return code
    }

    /// A code works once, so this is never retried. A failure means starting again.
    private static func exchange(code: String, verifier: String) async throws -> String {
        var req = URLRequest(url: QwertyOAuth.instance.appendingPathComponent("oauth/token"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: QwertyOAuth.tokenTimeout)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        req.httpBody = form(["grant_type": "authorization_code", "code": code, "redirect_uri": QwertyOAuth.redirectURI, "client_id": QwertyOAuth.clientID, "code_verifier": verifier])
        let data: Data, status: Int
        do {
            let (d, r) = try await http.data(for: req, delegate: noRedirects)
            data = d; status = (r as? HTTPURLResponse)?.statusCode ?? 0
        } catch { throw OAuthFailure.unreachable }
        struct Answer: Decodable { let access_token: String?; let token_type: String?; let error: String? }
        let answer = try? JSONDecoder().decode(Answer.self, from: data.prefix(20_000))
        guard (200..<300).contains(status) else {
            let known = [
                "invalid_grant": "That sign-in has expired or was already used. Start again.",
                "invalid_client": "qwerty.social does not know this app. Try again later.",
                "invalid_request": "Sign-in could not be completed. Start again.",
                "unauthorized_client": "This app is not allowed to sign in.",
                "invalid_scope": "This app asked for access that qwerty.social would not give.",
            ]
            throw OAuthFailure.server(answer?.error.flatMap { known[$0] } ?? "Sign-in did not finish (\(status)). Start again.")
        }
        guard let a = answer, a.token_type?.lowercased() == "bearer", let token = a.access_token, !token.isEmpty, token.utf8.count <= 4096,
              token.utf8.allSatisfy({ $0 >= 0x21 && $0 <= 0x7E }) else {
            throw OAuthFailure.server("qwerty.social sent an answer this app cannot use. Start again.")
        }
        return token
    }

    // MARK: who is signed in

    /// Asks qwerty.social who the token belongs to. Network trouble and 5xx are tried again with a growing pause. Any other
    /// answer, including a 401, gives nil and the caller just says "You're signed in."
    static func currentAccount() async -> OAuthAccount? {
        guard let token = TokenStore.load() else { return nil }
        var req = URLRequest(url: QwertyOAuth.instance.appendingPathComponent("api/v1/accounts/verify_credentials"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        struct Who: Decodable { let acct: String? }
        for attempt in 0..<3 {
            if attempt > 0 { try? await Task.sleep(nanoseconds: UInt64(500_000_000) << UInt64(attempt - 1)) }
            guard let (data, r) = try? await http.data(for: req, delegate: noRedirects), let status = (r as? HTTPURLResponse)?.statusCode else { continue }
            if status == 429 || status >= 500 { continue }
            guard status == 200, let acct = (try? JSONDecoder().decode(Who.self, from: data.prefix(200_000)))?.acct else { return nil }
            guard acct.range(of: "^[A-Za-z0-9_.@-]{1,200}$", options: .regularExpression) != nil else { return nil }
            return OAuthAccount(handle: acct.contains("@") ? "@" + acct : "@\(acct)@\(QwertyOAuth.instanceName)")
        }
        return nil
    }

    // MARK: sign out

    /// Asks the server to cancel the token, then forgets it here. The server can be unreachable or may not know the token
    /// (it answers 404 then). Either way the person is signed out on this device.
    static func signOut() async {
        defer { TokenStore.clear() }
        guard let token = TokenStore.load() else { return }
        var req = URLRequest(url: QwertyOAuth.instance.appendingPathComponent("oauth/revoke"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: QwertyOAuth.revokeTimeout)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        req.httpBody = form(["client_id": QwertyOAuth.clientID, "token": token, "token_type_hint": "access_token"])
        _ = try? await http.data(for: req, delegate: noRedirects)
    }

    // MARK: helpers

    private static func form(_ fields: [String: String]) -> Data {
        let unreserved = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
        return Data(fields.sorted { $0.key < $1.key }.map { k, v in
            "\(k.addingPercentEncoding(withAllowedCharacters: unreserved) ?? "")=\(v.addingPercentEncoding(withAllowedCharacters: unreserved) ?? "")"
        }.joined(separator: "&").utf8)
    }
}
