import Foundation
import CryptoKit
import CommonCrypto
import Security

/// End-to-end encrypted key vault, the same format as the PWA (vendor/qwerty-ai/qwerty-ai.js), so a vault set up on the
/// web opens on iOS and the other way round:
///   key  = PBKDF2-HMAC-SHA256(recovery key, salt, 600,000 rounds) → 256 bits
///   blob = { v: 1, alg: "AES-256-GCM", kdf: "PBKDF2-SHA256", iter, salt, iv, ct (ciphertext ‖ 16-byte tag), at }, base64.
/// The recovery key (32 Crockford base-32 characters, 160 random bits) exists only with the person. The account stores
/// the sealed blob; qwerty. can't open it. This device keeps the derived key in the Keychain (this device only).
struct VaultBlob: Codable, Sendable {
    var v = 1
    var alg = "AES-256-GCM"
    var kdf = "PBKDF2-SHA256"
    var iter = KeyVault.rounds
    var salt: String
    var iv: String
    var ct: String
    var at: String
}

struct VaultContents: Codable, Sendable {
    var prov: [String: ProviderConfig] = [:]
    var tr: [String: TranslatorConfig] = [:]
}

enum KeyVault {
    static let rounds = 600_000
    private static let alphabet = Array("0123456789ABCDEFGHJKMNPQRSTVWXYZ")

    static func newRecoveryKey() -> String {
        var bytes = [UInt8](repeating: 0, count: 20)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { fatalError("No secure random source") }
        var bits = 0, value = 0, out = ""
        for b in bytes { value = (value << 8) | Int(b); bits += 8; while bits >= 5 { out.append(alphabet[(value >> (bits - 5)) & 31]); bits -= 5 }; value &= (1 << bits) - 1 }
        return group(out)
    }
    /// Accepts lower case, spaces, and the look-alikes I/L (1) and O (0). Returns "" if it isn't 32 characters.
    static func normalize(_ s: String) -> String {
        let c = s.uppercased().map { $0 == "I" || $0 == "L" ? "1" : $0 == "O" ? "0" : $0 }.filter { $0.isASCII && ($0.isNumber || $0.isLetter) }
        return c.count == 32 ? group(String(c)) : ""
    }
    private static func group(_ s: String) -> String { stride(from: 0, to: s.count, by: 4).map { i in let a = s.index(s.startIndex, offsetBy: i); return String(s[a..<s.index(a, offsetBy: 4)]) }.joined(separator: "-") }

    static func newSalt() -> String { var b = [UInt8](repeating: 0, count: 16); _ = SecRandomCopyBytes(kSecRandomDefault, 16, &b); return Data(b).base64EncodedString() }

    static func derive(_ recovery: String, salt: String, rounds: Int = KeyVault.rounds) throws -> SymmetricKey {
        let norm = normalize(recovery)
        guard !norm.isEmpty, let saltData = Data(base64Encoded: salt) else { throw AIError(code: .setup, message: "That doesn’t look like a recovery key: 32 letters and numbers.") }
        var out = [UInt8](repeating: 0, count: 32)
        let pw = Array(norm.utf8)
        let status = pw.withUnsafeBufferPointer { p in saltData.withUnsafeBytes { s in
            p.baseAddress!.withMemoryRebound(to: CChar.self, capacity: pw.count) { pwc in
                CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), pwc, pw.count, s.bindMemory(to: UInt8.self).baseAddress, saltData.count,
                                     CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), UInt32(rounds), &out, out.count)
            }
        } }
        guard Int(status) == kCCSuccess else { throw AIError(code: .setup, message: "Couldn’t derive the key.") }
        return SymmetricKey(data: out)
    }
    static func seal(_ contents: VaultContents, key: SymmetricKey, salt: String) throws -> VaultBlob {
        let box = try AES.GCM.seal(try JSONEncoder().encode(contents), using: key, nonce: AES.GCM.Nonce())
        return VaultBlob(salt: salt, iv: Data(box.nonce).base64EncodedString(), ct: (box.ciphertext + box.tag).base64EncodedString(), at: ISO8601DateFormatter().string(from: .now))
    }
    static func open(_ blob: VaultBlob, key: SymmetricKey) throws -> VaultContents {
        guard let iv = Data(base64Encoded: blob.iv), let ct = Data(base64Encoded: blob.ct), ct.count >= 16 else { throw AIError(code: .setup, message: "The saved keys are damaged.") }
        do {
            let box = try AES.GCM.SealedBox(nonce: AES.GCM.Nonce(data: iv), ciphertext: ct.dropLast(16), tag: ct.suffix(16))
            return try JSONDecoder().decode(VaultContents.self, from: try AES.GCM.open(box, using: key))
        } catch { throw AIError(code: .setup, message: "That recovery key doesn’t open your keys.") }
    }

    // ── This device: the derived key in the Keychain, never synced (the blob syncs; the key doesn't) ──
    private static let account = "qwerty-vault-key", service = "social.qwerty.vault"
    private static var query: [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account, kSecAttrSynchronizable as String: false] }
    static func saveDeviceKey(_ key: SymmetricKey) {
        let data = key.withUnsafeBytes { Data($0) }
        SecItemDelete(query as CFDictionary)
        var q = query; q[kSecValueData as String] = data; q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(q as CFDictionary, nil)
    }
    static func loadDeviceKey() -> SymmetricKey? {
        var q = query; q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return SymmetricKey(data: d)
    }
    static func forgetDeviceKey() { SecItemDelete(query as CFDictionary) }
}

/// Where the sealed blob lives for the account. A stand-in until the server endpoint exists: replace `load`/`save` with
/// GET/PUT of the blob on the person's server (it stores ciphertext only), the way the PWA mock uses localStorage.
enum VaultSync {
    private static let k = "qwerty-ai-vault"
    static func load() -> VaultBlob? { UserDefaults.standard.data(forKey: k).flatMap { try? JSONDecoder().decode(VaultBlob.self, from: $0) } }
    static func save(_ b: VaultBlob?) { if let b, let d = try? JSONEncoder().encode(b) { UserDefaults.standard.set(d, forKey: k) } else { UserDefaults.standard.removeObject(forKey: k) } }
}
