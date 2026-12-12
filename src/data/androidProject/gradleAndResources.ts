import { AndroidProjectFile } from './types';

export const gradleAndResourceFiles: AndroidProjectFile[] = [
  {
    path: 'settings.gradle.kts',
    category: 'Gradle & Config',
    language: 'gradle',
    summary: 'Root Gradle settings declaring repositories and the :app module.',
    content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "VoiceBubble"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    category: 'Gradle & Config',
    language: 'gradle',
    summary: 'Top-level Gradle plugins (AGP 8.7.2, Kotlin 2.0.21, Compose Compiler, KSP).',
    content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
    id("com.google.devtools.ksp") version "2.0.21-1.0.27" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    category: 'Gradle & Config',
    language: 'properties',
    summary: 'Gradle JVM flags and AndroidX configuration.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    category: 'Gradle & Config',
    language: 'properties',
    summary: 'Pins Gradle 8.9 so Android Studio syncs cleanly out of the box.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'app/build.gradle.kts',
    category: 'Gradle & Config',
    language: 'gradle',
    summary: 'App module config: minSdk 26, targetSdk 34, Compose Material 3, Room, DataStore.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.srinath.voicebubble"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.srinath.voicebubble"
        minSdk = 26
        targetSdk = 34
        versionCode = 4
        versionName = "1.0.3"

        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.09.03")
    implementation(composeBom)

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.6")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.6")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.6")
    implementation("androidx.activity:activity-compose:1.9.2")

    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    // On-device settings persistence
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // On-device Room database for dictation history & daily stats
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")

    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
`,
  },
  {
    path: 'app/proguard-rules.pro',
    category: 'Gradle & Config',
    language: 'proguard',
    summary: 'Keep rules for Room entities and Android services in release APK builds.',
    content: `# Keep Room database and entities
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class *
-dontwarn androidx.room.paging.**

# Keep Android services and broadcast receivers
-keep class com.srinath.voicebubble.service.** { *; }
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'All permissions (overlay, mic, notifications, foreground service, boot), SpeechRecognizer queries, and AccessibilityService.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Floating bubble above all apps -->
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <!-- Microphone for free Android speech recognition -->
    <uses-permission android:name="android.permission.RECORD_AUDIO" />

    <!-- Keep floating bubble alive reliably -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />

    <!-- Foreground notification on Android 13+ -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <!-- Optional auto-start on phone reboot -->
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <!-- Optional: let Android's built-in SpeechRecognizer use online packs when offline pack isn't installed -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <!-- Required on Android 11+ so SpeechRecognizer & RecognitionService discovery work -->
    <queries>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
        <intent>
            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />
        </intent>
        <package android:name="com.google.android.tts" />
        <package android:name="com.google.android.googlequicksearchbox" />
        <package android:name="com.google.android.as" />
    </queries>

    <application
        android:name=".VoiceBubbleApp"
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.VoiceBubble">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Foreground service hosting the draggable floating mic bubble -->
        <service
            android:name=".service.FloatingBubbleService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="microphone" />

        <!-- Accessibility service that inserts dictated text at the cursor in any app -->
        <service
            android:name=".service.VoiceAccessibilityService"
            android:exported="true"
            android:label="@string/accessibility_service_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

        <!-- Starts the bubble on boot if enabled in Settings -->
        <receiver
            android:name=".service.BootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.LOCKED_BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>

    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/xml/accessibility_service_config.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Declares AccessibilityService window-content access so VoiceBubble can find the focused input field.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeViewFocused|typeViewTextSelectionChanged|typeWindowStateChanged|typeWindowsChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows|flagIncludeNotImportantViews"
    android:canRetrieveWindowContent="true"
    android:description="@string/accessibility_service_description"
    android:notificationTimeout="80"
    android:settingsActivity="com.srinath.voicebubble.MainActivity" />
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'App name and plain-English Accessibility service description.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">VoiceBubble</string>
    <string name="accessibility_service_label">VoiceBubble Typing Helper</string>
    <string name="accessibility_service_description">Allows VoiceBubble to insert your dictated text right at your cursor in WhatsApp, Gmail, Chrome, Docs, and other apps. VoiceBubble never reads passwords or sends anything off your phone.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Clean light window theme matching the calm soft-indigo and white Compose UI.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.VoiceBubble" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:statusBarColor">#F8F9FC</item>
        <item name="android:navigationBarColor">#FFFFFF</item>
        <item name="android:windowLightStatusBar">true</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_mic.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Vector drawable microphone icon for notification & bubble.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M12,14c1.66,0 3,-1.34 3,-3V5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6C9,12.66 10.34,14 12,14zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11H5c0,3.41 2.72,6.23 6,6.72V21h2v-3.28c3.28,-0.49 6,-3.31 6,-6.72H17.3z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Adaptive icon calm soft-indigo vector background.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#4F5BE8"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#6470F3"
        android:fillAlpha="0.35"
        android:pathData="M54,18a36,36 0,1 0,0 72a36,36 0,1 0,0 -72z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Adaptive icon clean white mic vector foreground.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:scaleX="2.1"
        android:scaleY="2.1"
        android:translateX="28.8"
        android:translateY="28.8">
        <path
            android:fillColor="#FFFFFF"
            android:pathData="M12,14c1.66,0 3,-1.34 3,-3V5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6C9,12.66 10.34,14 12,14zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11H5c0,3.41 2.72,6.23 6,6.72V21h2v-3.28c3.28,-0.49 6,-3.31 6,-6.72H17.3z" />
    </group>
</vector>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Adaptive launcher icon definition (no PNG assets required).',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    category: 'Manifest & Resources',
    language: 'xml',
    summary: 'Adaptive round launcher icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
];
