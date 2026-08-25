const streams = new Set<MediaStream>();
let patched = false;

export function watchMicrophoneStreams() {
  if (patched || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return;
  }
  patched = true;
  const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await original(constraints);
    streams.add(stream);
    stream.getTracks().forEach((track) => {
      track.addEventListener("ended", () => {
        if (stream.getTracks().every((item) => item.readyState === "ended")) {
          streams.delete(stream);
        }
      });
    });
    return stream;
  };
}

export function setMicrophoneEnabled(enabled: boolean) {
  for (const stream of streams) {
    for (const track of stream.getAudioTracks()) {
      track.enabled = enabled;
    }
  }
}
