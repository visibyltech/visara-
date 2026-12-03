// VISARA uses the device's built-in speech engine so spoken replies do not incur API charges.
let activeUtterance: SpeechSynthesisUtterance | null = null;

function loadAvailableVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const current = synth.getVoices();
  if (current.length) return Promise.resolve(current);
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener('voiceschanged', finish);
    window.setTimeout(finish, 1200);
  });
}

function chooseWarmFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((voice) => /^en([_-]|$)/i.test(voice.lang));
  const candidates = english.length ? english : voices;
  const femaleNames = /female|woman|samantha|victoria|karen|moira|tessa|ava|aria|jenny|sara|zira|susan|emma|olivia|google uk english female|google us english/i;
  const maleNames = /male|man|daniel|david|james|george|alex|fred|tom/i;
  return candidates.find((voice) => femaleNames.test(voice.name) && !maleNames.test(voice.name))
    || candidates.find((voice) => !maleNames.test(voice.name) && /google|natural|neural|premium|enhanced/i.test(voice.name))
    || candidates.find((voice) => !maleNames.test(voice.name))
    || candidates[0];
}

export function stopSpokenAudio() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  activeUtterance = null;
}

export async function playVisaraTts(text: string): Promise<void> {
  stopSpokenAudio();
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    throw new Error('Speech playback is not supported on this device.');
  }
  const cleanText = text.trim();
  if (!cleanText) throw new Error('There is no response text to speak.');
  const voices = await loadAvailableVoices();
  const utterance = new SpeechSynthesisUtterance(cleanText);
  const preferred = chooseWarmFemaleVoice(voices);
  if (preferred) utterance.voice = preferred;
  utterance.lang = preferred?.lang || 'en-GB';
  utterance.rate = 0.96;
  utterance.pitch = 1.12;
  await new Promise<void>((resolve, reject) => {
    utterance.onend = () => { if (activeUtterance === utterance) activeUtterance = null; resolve(); };
    utterance.onerror = () => { if (activeUtterance === utterance) activeUtterance = null; reject(new Error('Your phone could not play this response aloud.')); };
    activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  });
}

function encodeWav16kMono(samples:Float32Array,sourceRate:number):Blob{const rate=16000,ratio=sourceRate/rate,length=Math.max(1,Math.floor(samples.length/ratio)),buffer=new ArrayBuffer(44+length*2),v=new DataView(buffer);const w=(o:number,t:string)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};w(0,'RIFF');v.setUint32(4,36+length*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,length*2,true);for(let i=0;i<length;i++){const p=i*ratio,l=Math.floor(p),r=Math.min(l+1,samples.length-1),f=p-l,x=Math.max(-1,Math.min(1,samples[l]*(1-f)+samples[r]*f));v.setInt16(44+i*2,x<0?x*32768:x*32767,true);}return new Blob([buffer],{type:'audio/wav'});}
export async function transcribeAudioBlob(blob:Blob):Promise<string>{const C=window.AudioContext||(window as any).webkitAudioContext;if(!C)throw new Error('Audio decoding is not supported in this browser.');const ctx=new C();let wav:Blob;try{const a=await ctx.decodeAudioData(await blob.arrayBuffer()),mono=new Float32Array(a.length);for(let c=0;c<a.numberOfChannels;c++){const d=a.getChannelData(c);for(let i=0;i<d.length;i++)mono[i]+=d[i]/a.numberOfChannels;}wav=encodeWav16kMono(mono,a.sampleRate);}catch{throw new Error('Could not convert the recording. Please try recording again.');}finally{await ctx.close().catch(()=>{});}const b=new Uint8Array(await wav.arrayBuffer());let bin='';for(let i=0;i<b.length;i+=32768)bin+=String.fromCharCode(...b.subarray(i,i+32768));const res=await fetch('/api/ai/transcribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({audioBase64:btoa(bin),mimeType:'audio/wav'})});const raw=await res.text();let data:any;try{data=JSON.parse(raw);}catch{throw new Error('Voice service returned an invalid response (HTTP '+res.status+').');}if(!res.ok)throw new Error(data.error||'Voice transcription failed (HTTP '+res.status+').');return data.transcript||'';}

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
  onToolTriggered: (tool: { id?: string; name?: string; args?: Record<string, unknown> }) => void | Promise<void>;
}

export class OpenAILiveSessionClient {
  private peer: RTCPeerConnection | null = null;
  private stream: MediaStream | null = null;
  private channel: RTCDataChannel | null = null;
  private remoteAudio: HTMLAudioElement | null = null;

  async start(handlers: LiveSessionHandlers): Promise<void> {
    handlers.onStatus('connecting');
    try {
      const tokenResponse = await fetch('/api/ai/live-session', { method: 'POST' });
      const tokenData = await tokenResponse.json() as { clientSecret?: string; error?: string };
      if (!tokenResponse.ok || !tokenData.clientSecret) {
        throw new Error(tokenData.error || 'Could not create an OpenAI live voice session.');
      }

      this.peer = new RTCPeerConnection();
      this.remoteAudio = document.createElement('audio');
      this.remoteAudio.autoplay = true;
      this.remoteAudio.setAttribute('playsinline', 'true');
      this.peer.ontrack = (event) => {
        if (!this.remoteAudio) return;
        this.remoteAudio.srcObject = event.streams[0];
        this.remoteAudio.play().catch(() => {});
      };

      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.stream.getTracks().forEach((track) => this.peer?.addTrack(track, this.stream!));
      this.channel = this.peer.createDataChannel('oai-events');
      this.channel.onopen = () => handlers.onStatus('connected');
      this.channel.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data) as Record<string, any>;
          if (msg.type === 'input_audio_buffer.speech_started') handlers.onInterrupted();
          if (msg.type === 'conversation.item.input_audio_transcription.completed') {
            handlers.onInputTranscript(String(msg.transcript || ''));
          }
          if (msg.type === 'response.output_audio_transcript.delta') {
            handlers.onOutputTranscript(String(msg.delta || ''));
          }
          if (msg.type === 'response.function_call_arguments.done') {
            const args = (() => { try { return JSON.parse(msg.arguments || '{}'); } catch { return {}; } })();
            await handlers.onToolTriggered({ id: msg.call_id, name: msg.name, args });
            this.channel?.send(JSON.stringify({
              type: 'conversation.item.create',
              item: {
                type: 'function_call_output',
                call_id: msg.call_id,
                output: JSON.stringify({ queued: true, note: 'Task sent to VISARA Task Center for owner review.' }),
              },
            }));
            this.channel?.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }));
          }
          if (msg.type === 'error') handlers.onStatus('error', msg.error?.message || 'OpenAI live voice error.');
        } catch {
          handlers.onStatus('error', 'Could not read the live voice response.');
        }
      };

      const offer = await this.peer.createOffer();
      await this.peer.setLocalDescription(offer);
      const answerResponse = await fetch('https://api.openai.com/v1/realtime/calls', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + tokenData.clientSecret,
          'Content-Type': 'application/sdp',
        },
        body: offer.sdp,
      });
      if (!answerResponse.ok) {
        throw new Error((await answerResponse.text()) || 'OpenAI could not connect the live voice session.');
      }
      const answerSdp = await answerResponse.text();
      await this.peer.setRemoteDescription({ type: 'answer', sdp: answerSdp });
    } catch (error) {
      handlers.onStatus('error', error instanceof Error ? error.message : 'Unable to start OpenAI live voice.');
      this.stop();
    }
  }

  sendText(text: string) {
    if (!text.trim() || this.channel?.readyState !== 'open') return;
    this.channel.send(JSON.stringify({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] },
    }));
    this.channel.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }));
  }

  stop() {
    try {
      this.channel?.close();
      this.stream?.getTracks().forEach((track) => track.stop());
      this.peer?.close();
      if (this.remoteAudio) {
        this.remoteAudio.pause();
        this.remoteAudio.srcObject = null;
      }
    } catch {
      // Ignore media cleanup errors.
    }
    this.channel = null;
    this.stream = null;
    this.peer = null;
    this.remoteAudio = null;
  }
}
