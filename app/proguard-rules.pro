# Vosk / JNA
-keep class com.sun.jna.** { *; }
-keep class org.vosk.** { *; }
-keepclassmembers class * extends com.sun.jna.** { *; }

# ONNX Runtime
-keep class ai.onnxruntime.** { *; }

# Keep model/data classes used via reflection
-keep class com.aicommunicator.domain.model.** { *; }
