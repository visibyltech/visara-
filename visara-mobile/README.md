# VISARA Native Mobile App (React Native + Expo + EAS + Firebase Cloud Functions)

Created by **VISIBYL TECHNOLOGIES**.

## Architecture
- **Framework**: React Native + Expo SDK 52 + Expo Router + TypeScript
- **AI Core**: Backend Express + Gemini 4 Hydrogen Orchestrator + Gemini Live (`gemini-3.8-live`) + Gemini Transcription & TTS
- **Persistence & Security**: Firebase Authentication + Cloud Firestore (shared schema & hardened `firestore.rules`)
- **24/7 Background Automation**: Firebase Cloud Functions v2 (`visara-mobile/functions/src/index.ts`) — continues running follow-ups, scheduled posts, and WhatsApp webhooks even when your phone is turned off.

## Next Build & Deployment Steps

### 1. Run Locally on Device / Simulator
```bash
cd visara-mobile
npm install
npx expo start
```

### 2. Build Android APK (Direct Installation) & Android AAB (Google Play)
```bash
npm install -g eas-cli
eas login
eas build:configure
# Internal APK for direct Android phone installation:
eas build --platform android --profile preview
# Production AAB for Google Play Store:
eas build --platform android --profile production
```

### 3. Build iOS IPA & Submit to TestFlight
```bash
eas build --platform ios --profile production
eas submit --platform ios --latest
```

### 4. Deploy Persistent Background Automation (Firebase Cloud Functions)
```bash
cd visara-mobile/functions
npm install
npm run build
firebase deploy --only functions
```
