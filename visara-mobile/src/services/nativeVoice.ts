import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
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

export async function speakVisaraResponse(text: string): Promise<void> {
  Speech.stop();
  Speech.speak(text, {
    language: 'en-US',
    pitch: 1.02,
    rate: 0.98,
  });
}

export function interruptVisaraSpeech(): void {
  Speech.stop();
}
