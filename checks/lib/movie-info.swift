// What macOS (QuickTime's engine) thinks of a movie. Prints JSON.
import AVFoundation
let asset = AVURLAsset(url: URL(fileURLWithPath: CommandLine.arguments[1]))
let done = DispatchSemaphore(value: 0)
Task {
  do {
    let (playable, duration, tracks) = try await asset.load(.isPlayable, .duration, .tracks)
    var out: [String: Any] = ["playable": playable, "duration": duration.seconds, "audioTracks": tracks.filter { $0.mediaType == .audio }.count]
    if let v = tracks.first(where: { $0.mediaType == .video }) {
      let (size, fps, formats) = try await v.load(.naturalSize, .nominalFrameRate, .formatDescriptions)
      out["width"] = size.width; out["height"] = size.height; out["fps"] = fps
      let ext = CMFormatDescriptionGetExtensions(formats[0]) as? [String: Any] ?? [:]
      out["transfer"] = ext["CVImageBufferTransferFunction"]; out["primaries"] = ext["CVImageBufferColorPrimaries"]; out["matrix"] = ext["CVImageBufferYCbCrMatrix"]
    }
    let gen = AVAssetImageGenerator(asset: asset)
    gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
    let img = try await gen.image(at: CMTime(seconds: duration.seconds / 2, preferredTimescale: 600)).image
    out["decoded"] = "\(img.width)x\(img.height)"
    print(String(data: try JSONSerialization.data(withJSONObject: out), encoding: .utf8)!)
  } catch { print("{\"error\":\"\(error.localizedDescription)\"}") }
  done.signal()
}
done.wait()
