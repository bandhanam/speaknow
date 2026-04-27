pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
    plugins {
        id("com.android.application") version "8.5.2"
        id("org.jetbrains.kotlin.android") version "1.9.24"
        id("org.jetbrains.kotlin.jvm") version "1.9.24"
        id("org.jetbrains.kotlin.plugin.compose") version "1.9.24"
        id("org.jetbrains.compose") version "1.6.11"
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        maven { url = uri("https://maven.pkg.jetbrains.space/public/p/compose/dev") }
        maven { url = uri("https://alphacephei.com/maven/") } // Vosk
    }
}

rootProject.name = "AiCommunicator"

// The :preview module is JVM-only and always available.
include(":preview")

// The Android :app module is only included when an Android SDK is configured
// (local.properties with sdk.dir, or ANDROID_HOME / ANDROID_SDK_ROOT env vars).
// This lets `gradlew :preview:run` work on machines without the Android SDK.
val hasAndroidSdk = file("local.properties").exists() ||
    System.getenv("ANDROID_HOME") != null ||
    System.getenv("ANDROID_SDK_ROOT") != null
if (hasAndroidSdk) {
    include(":app")
} else {
    logger.lifecycle("Android SDK not detected — skipping :app module. Run `npm run run:local` to set it up.")
}
