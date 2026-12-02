import AVFoundation
import Observation
import MediaPlayer

@Observable @MainActor
final class PlayerModel {
    var current: Episode?
    var playing = false
    var position: TimeInterval = 0
    var rate: Float = 1
    var queue: [Episode] = []
    var progress: [String: TimeInterval] = [:]   // Continue listening
    var mode: Mode = .audio
    enum Mode { case audio, video }

    let av = AVPlayer()
    private var timeObserver: Any?

    func play(_ e: Episode, from t: TimeInterval? = nil) {
        if current?.id != e.id {
            current = e
            if let url = e.video ?? e.audio { av.replaceCurrentItem(with: AVPlayerItem(url: url)) }
            mode = e.video != nil ? .video : .audio
            observe()
        }
        let start = t ?? progress[e.id] ?? 0
        // Session first, so the first second isn't silenced by the Ring/Silent switch (default category).
        if e.video != nil { try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback) }
        else { try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, policy: .longFormAudio) }
        try? AVAudioSession.sharedInstance().setActive(true)
        av.isMuted = false
        av.seek(to: CMTime(seconds: start, preferredTimescale: 600))
        av.playImmediately(atRate: rate)
        playing = true
        updateNowPlaying()
    }
    func toggle() { playing ? pause() : current.map { play($0) } }
    func pause() { av.pause(); playing = false; save() }
    func skip(_ s: TimeInterval) { av.seek(to: CMTime(seconds: max(0, position + s), preferredTimescale: 600)) }
    /// Mini player dismissed: stop, keep progress so it shows in Continue listening.
    func dismiss() { pause(); current = nil }

    private func save() { if let id = current?.id { progress[id] = position } }
    private func observe() {
        if let o = timeObserver { av.removeTimeObserver(o) }
        timeObserver = av.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main) { [weak self] t in
            MainActor.assumeIsolated { self?.position = t.seconds }
        }
    }
    private func updateNowPlaying() {
        guard let e = current else { return }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [
            MPMediaItemPropertyTitle: e.title,
            MPMediaItemPropertyArtist: Sample.show(e.show)?.title ?? "",
            MPMediaItemPropertyPlaybackDuration: Double(e.minutes * 60),
            MPNowPlayingInfoPropertyElapsedPlaybackTime: position,
        ]
    }
}
