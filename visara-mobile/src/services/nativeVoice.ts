import { Audio } from 'expo-av';
import { Audio } from 'expo-av';
import { VISARA_BACKEND_URL } from '../config/firebase';

let activeRecording: Audio.Recording | null = null;

export async function startNativeMicRecording(): Promise<void> {
  const permission = await Audio.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Microphone permission is required for VISARA voice commands.');
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
    staysActiveInBackground: true,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY
  );
  activeRecording = recording;
}

export async function stopNativeMicRecording(): Promise<string> {
  if (!activeRecording) return '';
  await activeRecording.stopAndUnloadAsync();
  const uri = activeRecording.getURI();
  activeRecording = null;
  if (!uri) return '';

  const response = await fetch(uri);
  const blob = await response.blob();
  const reader = new FileReader();
  const base64: string = await new Promise((resolve, reject) => {
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  const res = await fetch(`${VISARA_BACKEND_URL}/api/ai/transcribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64: base64, mimeType: 'audio/m4a' }),
  });
  const data = (await res.json()) as { transcript?: string };
  return data.transcript || '';
}

let activeSpeech: Audio.Sound | null = null;

export async function speakVisaraResponse(text: string): Promise<void> {
  await interruptVisaraSpeech();
  const response = await fetch(`${VISARA_BACKEND_URL}/api/ai/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const data = await response.json() as { audioBase64?: string; error?: string };
  if (!response.ok || !data.audioBase64) {
    throw new Error(data.error || 'VISARA could not generate speech.');
  }
  const sound = new Audio.Sound();
  activeSpeech = sound;
  await sound.loadAsync({ uri: `data:audio/wav;base64,${data.audioBase64}` });
  await sound.playAsync();
  sound.setOnPlaybackStatusUpdate((status) => {
    if (status.isLoaded && status.didJustFinish) {
      sound.unloadAsync().catch(() => {});
      if (activeSpeech === sound) activeSpeech = null;
    }
  });
}

export async function interruptVisaraSpeech(): Promise<void> {\n  const sound = activeSpeech;\n  activeSpeech = null;\n  if (sound) {\n    await sound.stopAsync().catch(() => {});\n    await sound.unloadAsync().catch(() => {});\n  }\n}
