import { useCallback, useEffect, useRef, useState } from "react";

type ToolCall = { id?: string; name: string; arguments?: string };

type Options = {
  onToolCall: (call: ToolCall) => Promise<string>;
  onInterruption: () => void;
  onCaption: (caption: string) => void;
  onAgentAudioDone: () => void;
};

type VoiceStatus = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "error";

const INPUT_SAMPLE_RATE = 16_000;
const OUTPUT_SAMPLE_RATE = 24_000;

function downsampleToPcm16(input: Float32Array, sourceRate: number): ArrayBuffer {
  const ratio = sourceRate / INPUT_SAMPLE_RATE;
  const output = new Int16Array(Math.floor(input.length / ratio));
  for (let index = 0; index < output.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, input[Math.floor(index * ratio)] ?? 0));
    output[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return output.buffer;
}

export function useVoiceBridge({ onToolCall, onInterruption, onCaption, onAgentAudioDone }: Options) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const socketRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackRef = useRef(0);
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const queuedControlsRef = useRef<Record<string, unknown>[]>([]);
  const audioGenerationRef = useRef(0);
  const sessionReadyRef = useRef(false);
  const holdAudioRef = useRef(false);
  const toolInFlightRef = useRef(0);
  const pendingAudioRef = useRef<ArrayBuffer[]>([]);
  const injectPlaybackRef = useRef<"idle" | "waiting" | "heard">("idle");
  const ignoreInterruptUntilRef = useRef(0);
  const injectStartedAtRef = useRef(0);
  const discardUntilThinkRef = useRef(false);

  const stopPlayback = useCallback(() => {
    pendingAudioRef.current = [];
    sourcesRef.current.forEach((source) => {
      try {
        source.stop();
      } catch {
        // The source may have already finished.
      }
    });
    sourcesRef.current.clear();
    playbackRef.current = 0;
  }, []);

  const stop = useCallback(() => {
    audioGenerationRef.current += 1;
    sessionReadyRef.current = false;
    playbackRef.current = 0;
    holdAudioRef.current = false;
    toolInFlightRef.current = 0;
    injectPlaybackRef.current = "idle";
    injectStartedAtRef.current = 0;
    discardUntilThinkRef.current = false;
    pendingAudioRef.current = [];
    socketRef.current?.close();
    socketRef.current = null;
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void inputContextRef.current?.close();
    inputContextRef.current = null;
    void outputContextRef.current?.close();
    outputContextRef.current = null;
    sourcesRef.current.clear();
    setStatus("idle");
  }, []);

  const play = useCallback(async (bytes: ArrayBuffer) => {
    const context = outputContextRef.current ?? new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE });
    outputContextRef.current = context;
    if (context.state === "suspended") await context.resume();
    const pcm = new Int16Array(bytes);
    const buffer = context.createBuffer(1, pcm.length, OUTPUT_SAMPLE_RATE);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < pcm.length; index += 1) channel[index] = pcm[index] / 0x8000;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => sourcesRef.current.delete(source);
    sourcesRef.current.add(source);
    playbackRef.current = Math.max(playbackRef.current, context.currentTime + 0.03);
    source.start(playbackRef.current);
    playbackRef.current += buffer.duration;
    if (injectPlaybackRef.current === "waiting") injectPlaybackRef.current = "heard";
  }, []);

  const flushPendingAudio = useCallback(async () => {
    holdAudioRef.current = false;
    const queued = pendingAudioRef.current.splice(0);
    for (const chunk of queued) {
      await play(chunk);
    }
  }, [play]);

  const cutSpeech = useCallback(() => {
    audioGenerationRef.current += 1;
    holdAudioRef.current = false;
    injectPlaybackRef.current = "idle";
    discardUntilThinkRef.current = true;
    stopPlayback();
  }, [stopPlayback]);

  const send = useCallback((payload: Record<string, unknown>) => {
    if (payload.type === "inject_narration") {
      audioGenerationRef.current += 1;
      stopPlayback();
      discardUntilThinkRef.current = false;
      injectPlaybackRef.current = "waiting";
      injectStartedAtRef.current = Date.now();
      ignoreInterruptUntilRef.current = Date.now() + 2000;
    }
    if (sessionReadyRef.current && socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload));
      return;
    }
    queuedControlsRef.current.push(payload);
  }, [stopPlayback]);

  const start = useCallback(async () => {
    try {
      audioGenerationRef.current += 1;
      sessionReadyRef.current = false;
      playbackRef.current = 0;
      holdAudioRef.current = false;
      toolInFlightRef.current = 0;
      pendingAudioRef.current = [];
      sourcesRef.current.clear();
      queuedControlsRef.current = [];
      discardUntilThinkRef.current = false;
      setStatus("connecting");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const input = new AudioContext();
      inputContextRef.current = input;
      if (input.state === "suspended") await input.resume();
      const source = input.createMediaStreamSource(stream);
      const processor = input.createScriptProcessor(2048, 1, 1);
      processorRef.current = processor;
      processor.onaudioprocess = (event) => {
        const socket = socketRef.current;
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(downsampleToPcm16(event.inputBuffer.getChannelData(0), input.sampleRate));
        }
      };
      source.connect(processor);
      const silentOutput = input.createGain();
      silentOutput.gain.value = 0;
      processor.connect(silentOutput);
      silentOutput.connect(input.destination);

      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(`${protocol}//${location.host}/ws/voice`);
      socket.binaryType = "arraybuffer";
      socketRef.current = socket;
      socket.onopen = () => setStatus("listening");
      socket.onmessage = async (event) => {
        if (event.data instanceof ArrayBuffer) {
          const playingInject = injectPlaybackRef.current !== "idle";
          if (!playingInject && discardUntilThinkRef.current) return;
          if (!playingInject && (holdAudioRef.current || toolInFlightRef.current > 0)) {
            pendingAudioRef.current.push(event.data);
            return;
          }
          await play(event.data);
          return;
        }
        const message = JSON.parse(String(event.data)) as {
          type: string;
          state?: VoiceStatus;
          speaker?: string;
          text?: string;
          id?: string;
          name?: string;
          arguments?: string;
        };
        if (message.type === "session_ready") {
          sessionReadyRef.current = true;
          queuedControlsRef.current.splice(0).forEach((payload) => socket.send(JSON.stringify(payload)));
        }
        if (message.type === "voice_state" && message.state) {
          if (message.state === "thinking") {
            discardUntilThinkRef.current = false;
            holdAudioRef.current = true;
          }
          if (message.state === "speaking" && toolInFlightRef.current === 0) {
            await flushPendingAudio();
          }
          setStatus(message.state);
        }
        if (message.type === "agent_audio_done") {
          if (injectPlaybackRef.current === "waiting") return;
          if (injectPlaybackRef.current === "heard" && Date.now() - injectStartedAtRef.current < 2500) return;
          if (injectPlaybackRef.current === "heard") injectPlaybackRef.current = "idle";
          holdAudioRef.current = false;
          const generation = audioGenerationRef.current;
          window.setTimeout(() => {
            if (generation === audioGenerationRef.current) onAgentAudioDone();
          }, Math.max(0, (playbackRef.current - (outputContextRef.current?.currentTime ?? 0)) * 1000));
        }
        if (message.type === "transcript" && message.speaker === "agent") onCaption(message.text ?? "");
        if (message.type === "flush_audio") {
          stopPlayback();
        }
        if (message.type === "interruption") {
          if (Date.now() < ignoreInterruptUntilRef.current) return;
          audioGenerationRef.current += 1;
          holdAudioRef.current = false;
          discardUntilThinkRef.current = false;
          toolInFlightRef.current = 0;
          injectPlaybackRef.current = "idle";
          stopPlayback();
          onInterruption();
          setStatus("listening");
        }
        if (message.type === "tool_call" && message.name) {
          toolInFlightRef.current += 1;
          holdAudioRef.current = true;
          pendingAudioRef.current = [];
          const content = await onToolCall({ id: message.id, name: message.name, arguments: message.arguments });
          socket.send(JSON.stringify({ type: "function_call_response", id: message.id, name: message.name, content }));
          toolInFlightRef.current = Math.max(0, toolInFlightRef.current - 1);
          if (message.name === "control_guided_tour") {
            audioGenerationRef.current += 1;
            stopPlayback();
            holdAudioRef.current = false;
          } else if (toolInFlightRef.current === 0) {
            await flushPendingAudio();
          }
        }
        if (message.type === "voice_error") setStatus("error");
      };
      socket.onclose = () => {
        if (socketRef.current === socket) setStatus("idle");
      };
      socket.onerror = () => setStatus("error");
    } catch {
      stop();
      setStatus("error");
    }
  }, [flushPendingAudio, onAgentAudioDone, onCaption, onInterruption, onToolCall, play, stop, stopPlayback]);

  useEffect(() => stop, [stop]);
  return { status, start, stop, send, cutSpeech };
}
