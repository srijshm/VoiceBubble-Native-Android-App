export interface BuildStep {
  number: string;
  title: string;
  summary: string;
  details: string[];
}

export interface AndroidFixItem {
  title: string;
  symptom: string;
  fix: string[];
}

export const BUILD_APK_STEPS: BuildStep[] = [
  {
    number: '00',
    title: 'Easiest Option: Download VoiceBubble.apk directly from GitHub (No Android Studio needed)',
    summary: 'Vercel only hosts websites and cannot install an Android APK — GitHub Actions builds your real APK automatically for free.',
    details: [
      'Push/sync this project from AI Studio to your GitHub repo (github.com/srijshm/VoiceBubble-Native-Android-App).',
      'Open github.com/srijshm/VoiceBubble-Native-Android-App/actions on your phone or computer and tap the latest "Build VoiceBubble Android APK" run.',
      'Wait ~3 minutes for the green checkmark, scroll down to Artifacts, and tap "VoiceBubble-APK" to download the ZIP.',
      'Unzip it on your Android phone, tap VoiceBubble.apk, allow "Install unknown apps" when prompted, and tap Install.',
    ],
  },
  {
    number: '01',
    title: 'Alternative (Build on your own PC/Mac): Install Android Studio (100% free)',
    summary: 'If you prefer building offline on your computer instead of GitHub Actions.',
    details: [
      'Go to developer.android.com/studio on your Windows PC or Mac and download Android Studio (free, no credit card or account required).',
      'Run the installer and keep all default choices ("Standard" setup). Let it finish downloading the Android SDK components (~10 minutes).',
    ],
  },
  {
    number: '02',
    title: 'Open the VoiceBubble project (2 easy ways)',
    summary: 'Easiest path: click "Download ZIP" at the top right, unzip it, and open the folder directly.',
    details: [
      'Fastest method: Click "Download ZIP" here, right-click the downloaded VoiceBubble-AndroidStudio.zip, and choose Extract All. Then open Android Studio → click Open → select the extracted VoiceBubble folder.',
      'Manual paste method: In Android Studio click New Project → Empty Activity (Compose), name it VoiceBubble with package com.srinath.voicebubble and Minimum SDK API 26, then switch the left sidebar from "Android" to "Project" view and paste each file from the Project Files tab at its exact path.',
      'Wait 1–2 minutes while Gradle Sync finishes (watch the small progress bar at the bottom right of Android Studio).',
    ],
  },
  {
    number: '03',
    title: 'Build your APK file',
    summary: 'Two clicks in the top menu produce your installable app.',
    details: [
      'In the top menu bar of Android Studio, click Build → Build Bundle(s) / APK(s) → Build APK(s).',
      'When it finishes, a small notification pops up at the bottom right saying "APK(s) generated successfully" — click "locate" inside that notification.',
      'You will see app-debug.apk inside app/build/outputs/apk/debug/. This is your complete, ready-to-install VoiceBubble app.',
    ],
  },
  {
    number: '04',
    title: 'Copy to your phone & install',
    summary: 'Transfer app-debug.apk to your Android phone and tap it to install.',
    details: [
      'Send app-debug.apk to your phone using a USB cable, Google Drive, or WhatsApp ("Message Yourself").',
      'Tap app-debug.apk on your phone. Android will ask to enable "Install unknown apps" for Files / Chrome / WhatsApp — tap Settings, switch it On, go back, and tap Install.',
      'Open VoiceBubble once, tap the 4 setup buttons (Float over apps, Microphone, Notification, and Typing helper), then tap "Show floating bubble". You are ready to dictate in any app.',
    ],
  },
];

export const OPTIONAL_ENGINES = [
  {
    name: 'Built-in Android SpeechRecognizer (Default — Active Now)',
    cost: '100% Free · Zero Setup',
    description:
      'Already built into VoiceBubble. Supports en-IN, hi-IN, ta-IN, te-IN, kn-IN, ml-IN, mr-IN, bn-IN, gu-IN, and pa-IN with automatic language detection on Android 13+, Indian accent optimization, and automatic punctuation. Works without any API key or sign-in.',
    steps: [
      'For best offline speed: on your phone go to Settings → Google → Settings for Google apps → Search, Assistant & Voice → Voice → Languages / Offline speech recognition, and download "English (India)" and "Hindi".',
    ],
  },
  {
    name: 'Optional Upgrade A: Vosk Offline Models (100% Free, Fully Offline)',
    cost: 'Optional · 100% Free Open-Source',
    description:
      'If you ever want speech recognition that never touches Google services at all, Vosk runs dedicated Indian English (~40 MB) and Hindi (~42 MB) models completely offline inside the app.',
    steps: [
      'Add implementation("com.alphacephei:vosk-android:0.3.47") to app/build.gradle.kts.',
      'Download vosk-model-small-en-in-0.4 and vosk-model-small-hi-0.22 from alphacephei.com/vosk/models and place them in app/src/main/assets/.',
      'Swap IndianSpeechEngine to stream audio to Vosk SpeechService when offline mode is selected.',
    ],
  },
  {
    name: 'Optional Upgrade B: Gemini API Free Tier (Mixed Hinglish Cleanup)',
    cost: 'Optional · Free Tier Available',
    description:
      'VoiceBubble works 100% without any key. If you later want optional cloud punctuation/Hinglish cleanup, Google AI Studio offers a free Gemini API tier.',
    steps: [
      'Visit aistudio.google.com/apikey, sign in with Google, and click "Create API key" (free tier requires no billing card).',
      'Send only the raw recognized text to Gemini Flash when online to polish mixed Hindi-English grammar — keep this opt-in so default mode stays 100% on-device.',
    ],
  },
];

export const ANDROID_TROUBLESHOOTING: AndroidFixItem[] = [
  {
    title: 'Android 13/14 "Restricted setting" blocks Accessibility',
    symptom: 'When turning on VoiceBubble in Accessibility settings, Android says "For your security, this setting is currently unavailable."',
    fix: [
      'This happens on Android 13+ for any app installed via an APK file instead of the Play Store.',
      'Open your phone Settings → Apps → See all apps → VoiceBubble.',
      'Tap the three dots (⋮) in the top-right corner → tap "Allow restricted settings" and confirm with your fingerprint or PIN.',
      'Now return to Settings → Accessibility → Installed apps → VoiceBubble and switch it On.',
    ],
  },
  {
    title: 'Phone kills the floating bubble after a few hours (Battery Optimization)',
    symptom: 'The bubble disappears overnight or after locking your phone on Samsung, Xiaomi/Redmi, OnePlus, Vivo, or Oppo.',
    fix: [
      'Open VoiceBubble → Settings → tap "Open battery settings" (or go to Phone Settings → Apps → VoiceBubble → Battery).',
      'Choose "Unrestricted" (Samsung/Pixel) or "No restrictions" (Xiaomi/MIUI/HyperOS) or "Allow background activity" (OnePlus/Oppo/Vivo).',
      'On Xiaomi/Redmi phones, also turn on "Autostart" inside App Info so "Start bubble when phone turns on" works reliably.',
    ],
  },
  {
    title: 'Banking, UPI, or Password fields block automatic typing',
    symptom: 'You dictate into GPay, PhonePe, HDFC/SBI, or a password box and text does not appear automatically.',
    fix: [
      'Android intentionally blocks Accessibility services from reading or typing into password fields and secure banking screens.',
      'VoiceBubble handles this automatically: it never touches password fields, and whenever an app blocks typing, it copies your text to the clipboard and shows a gentle "Copied, tap Paste" message so you can long-press and paste in one tap.',
    ],
  },
  {
    title: 'Offline speech recognition says "No internet right now"',
    symptom: 'Dictation works on Wi-Fi/5G but stops when offline or on weak signal.',
    fix: [
      'Open your phone Settings → System (or Google) → Languages & input → On-device recognition / Google Voice Typing → Offline speech recognition.',
      'Download "English (India)" and "Hindi" (plus Tamil, Telugu, etc. if you use them). Once downloaded, VoiceBubble automatically uses on-device recognition.',
    ],
  },
  {
    title: 'Speech pauses too early or waits too long before stopping',
    symptom: 'You pause mid-sentence to think and the bubble stops, or you finish speaking and want it to insert faster.',
    fix: [
      'Open VoiceBubble → Settings → adjust "Auto-stop pause" between 1.0 sec and 4.0 sec (default is 2.0 sec).',
      'You can also tap the red pulsing bubble anytime to stop immediately and insert your text right away.',
    ],
  },
];
