// VISARA Dual-Mode Voice Engine
let activeAudioEl: HTMLAudioElement | null = null;

export function stopSpokenAudio() {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
}

export async function playVisaraTts(text: string): Promise<void> {
  stopSpokenAudio();
  const res = await fetch('/api/ai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const raw = await res.text();
  let data: { audioBase64?: string; error?: string };
  try { data = JSON.parse(raw) as { audioBase64?: string; error?: string }; }
  catch { throw new Error(`Voice service returned an invalid response (HTTP ${res.status}). Please try again shortly.`); }
  if (!res.ok || !data.audioBase64) throw new Error(data.error || 'VISARA could not prepare voice playback.');
  const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
  activeAudioEl = audio;
  audio.onended = () => { if (activeAudioEl === audio) activeAudioEl = null; };
  audio.onerror = () => { if (activeAudioEl === audio) activeAudioEl = null; };
  try {
    await audio.play();
  } catch (error) {
    activeAudioEl = null;
    throw new Error(error instanceof Error ? error.message : 'Your browser blocked audio playback. Tap Replay Voice again.');
  }
}

export async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  const audioBase64 = btoa(binary);
  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType: blob.type || 'audio/webm' }),
  });
  const raw = await res.text();
  let data: { transcript?: string; error?: string };
  try { data = JSON.parse(raw) as { transcript?: string; error?: string }; }
  catch { throw new Error(`Voice recognition service returned an invalid response (HTTP ${res.status}). Please try again shortly.`); }
  if (!res.ok) throw new Error(data.error || 'Voice transcription failed');
  return data.transcript || '';
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 0x8000;
  }
  return float32;
}

export interface LiveSessionHandlers {
  onStatus: (status: 'connecting' | 'connected' | 'closed' | 'error', detail?: string) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onInterrupted: () => void;
  onToolTriggered: (tool: { id?: string; name?: string; args?: Record<string, unknown> }) => void;
}

export class GeminiLiveSessionClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextStartTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];

  async start(handlers: LiveSessionHandlers): Promise<void> {
    handlers.onStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
    this.ws = ws;

    this.inputCtx = new AudioContext({ sampleRate: 16000 });
    this.outputCtx = new AudioContext({ sampleRate: 24000 });
    this.nextStartTime = this.outputCtx.currentTime;

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = this.inputCtx.createMediaStreamSource(this.stream);
    this.processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
    source.connect(this.processor);
    this.processor.connect(this.inputCtx.destination);

    this.processor.onaudioprocess = (e) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        const base64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
        this.ws.send(JSON.stringify({ audio: base64 }));
      }
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data) as {
        status?: string;
        error?: string;
        audio?: string;
        inputTranscript?: string;
        outputTranscript?: string;
        interrupted?: boolean;
        toolTriggered?: { id?: string; name?: string; args?: Record<string, unknown> };
      };

      if (msg.status === 'connected') handlers.onStatus('connected');
      if (msg.status === 'closed') handlers.onStatus('closed');
      if (msg.error) handlers.onStatus('error', msg.error);
      if (msg.inputTranscript) handlers.onInputTranscript(msg.inputTranscript);
      if (msg.outputTranscript) handlers.onOutputTranscript(msg.outputTranscript);
      if (msg.toolTriggered) handlers.onToolTriggered(msg.toolTriggered);

      if (msg.interrupted) {
        this.clearPlaybackQueue();
        handlers.onInterrupted();
      }
      if (msg.audio && this.outputCtx) {
        this.schedulePcmPlayback(msg.audio);
      }
    };

    ws.onerror = () => {
      handlers.onStatus('error', 'WebSocket connection error.');
    };
    ws.onclose = () => {
      handlers.onStatus('closed');
    };
  }

  private schedulePcmPlayback(base64Audio: string) {
    if (!this.outputCtx) return;
    const float32 = base64Pcm16ToFloat32(base64Audio);
    const buffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(new Float32Array(float32), 0);

    const src = this.outputCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.outputCtx.destination);

    const startAt = Math.max(this.outputCtx.currentTime, this.nextStartTime);
    src.start(startAt);
    this.nextStartTime = startAt + buffer.duration;
    this.activeSources.push(src);
    src.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== src);
    };
  }

  clearPlaybackQueue() {
    for (const s of this.activeSources) {
      try {
        s.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  sendText(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ text }));
    }
  }

  stop() {
    this.clearPlaybackQueue();
    try {
      this.processor?.disconnect();
      this.stream?.getTracks().forEach((t) => t.stop());
      this.inputCtx?.close();
      this.outputCtx?.close();
      this.ws?.close();
    } catch {
      // ignore cleanup errors
    }
    this.ws = null;
    this.processor = null;
    this.stream = null;
    this.inputCtx = null;
    this.outputCtx = null;
  }
}
