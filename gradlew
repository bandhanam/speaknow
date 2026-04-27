#!/usr/bin/env sh
# Tiny gradlew for Unix shells (Git Bash, WSL, macOS, Linux).
DIR="$(cd "$(dirname "$0")" && pwd)"
JAR="$DIR/gradle/wrapper/gradle-wrapper.jar"

if [ ! -f "$JAR" ]; then
  echo "gradle-wrapper.jar missing — downloading..."
  mkdir -p "$DIR/gradle/wrapper"
  curl -fSL "https://raw.githubusercontent.com/gradle/gradle/v8.7.0/gradle/wrapper/gradle-wrapper.jar" -o "$JAR"
fi

exec java -classpath "$JAR" org.gradle.wrapper.GradleWrapperMain "$@"
