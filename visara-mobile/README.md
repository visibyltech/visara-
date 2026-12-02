# VISARA Native Mobile App (React Native + Expo + EAS + Firebase)

Created by **VISIBYL TECHNOLOGIES**.

## Architecture
- **Framework**: React Native + Expo SDK 52 + Expo Router + TypeScript
- **AI Core**: OpenAI Responses API for chat and image understanding, OpenAI transcription and speech generation, and OpenAI Realtime for live voice
- **Persistence & Security**: Firebase Authentication + Cloud Firestore (shared schema & hardened `firestore.rules`)
- **Backend / Notifications**: The project is configured for Firebase Spark. Server-side Cloud Functions are not deployable on Spark, so automated push notifications triggered by Firestore events are not active in this setup.

## Next Build & Deployment Steps

### 1. Run Locally on Device / Simulator
```bash
cd visara-mobile
npm install
npx expo start
```

### 2. Build Android APK (Direct Installation) & Android AAB (Google Play)

The APK is a separate native build; deploying the web project to Vercel does not create or install an APK. Run the EAS command below and download the APK from the EAS build page when the build finishes.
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

An iOS internal build is configured for registered test devices; the production profile creates a store-distribution build. iPhone installation is not the same as Android APK sideloading: use registered-device installation or TestFlight/App Store.
```bash
eas build --platform ios --profile preview  # internal test build for registered iPhones
eas build --platform ios --profile production  # App Store distribution
eas submit --platform ios --latest
```

### 4. Firebase Spark plan limitations

This project uses the dedicated Firebase project `visara-986d0` and the default Firestore database. Cloud Functions are intentionally not included in the Firebase CLI deployment configuration because deploying them requires the Blaze plan. Firestore live listeners and Firebase Authentication can still be used on Spark. Server-triggered push notifications and scheduled background jobs need a separate backend that supports your free-tier constraints; they are not enabled by this Firebase-only setup.


## Owner sign-in and push notifications

The mobile app uses the same Firebase Authentication project and Firestore database as the web workspace. Sign in with the owner email and password for `visibyl.biz@gmail.com`. Google sign-in is not used for workspace login.

### Required one-time setup

1. In Firebase Console, open Authentication → Sign-in method and enable Email/Password. Create the owner account `visibyl.biz@gmail.com` with a password if it does not already exist.
2. Run `eas login` and `eas init` from this directory to link the app to an Expo/EAS project. Keep the generated `extra.eas.projectId` in app config.
3. Run `eas credentials -p android` to create or inspect the Android signing key. Copy its SHA-1 fingerprint.
4. No Google OAuth client ID is required for app sign-in. Android SHA-1 is only needed if you later add a separate Google integration.
5. Configure Android push credentials in EAS: `eas credentials -p android` → Push Notifications → FCM V1. Upload a Firebase service-account JSON for the same Firebase project. Do not commit the private service-account JSON.
6. Deploy Firestore rules from the repository root: `firebase deploy --only firestore:rules`.
7. Build and deploy the push/task Cloud Functions: run `cd visara-mobile/functions && npm install && npm run build`, return to the repository root with `cd ../..`, then run `firebase deploy --only functions`. Cloud Functions deployment requires the Firebase project to be on the Blaze plan with a billing account attached. Cloud Functions has a no-cost usage quota, but usage above it and some build/storage resources can incur charges; set budget alerts before enabling billing.
8. Build an installable Android APK: `eas build --platform android --profile preview`. Install the generated APK on the phone and allow notifications when prompted.

### Runtime behaviour

- The app stores each authenticated phone's Expo push token in the owner's `pushDevices` records.
- The Tasks tab listens to Firestore for live updates. Server-triggered push notifications are not active while using Spark without a separate backend.
- Tapping a task notification opens the Tasks tab and highlights that task.
- The Tasks tab listens to the shared Firestore `tasks` collection for live updates.

### Important testing notes

- Push notifications require an installed native development/preview/production build; a browser tab cannot receive Android app push notifications.
- Android requires the FCM V1 service-account credential in EAS. The Expo project ID and Android OAuth client ID must also be configured before a real APK can be built and tested.
- The current mobile Leads/WhatsApp/Email/Social modules are navigation placeholders, not full native implementations. The web workspace remains the complete interface for those modules while mobile task sync and notifications are brought online.
