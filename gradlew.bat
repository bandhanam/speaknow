@rem Gradle startup script for Windows
@if "%DEBUG%"=="" @echo off
@rem ##########################################################################
@rem
@rem  AiCommunicator gradlew.bat
@rem  Bootstraps gradle-wrapper.jar on first run, then forwards every arg
@rem  to the standard Gradle wrapper main class.
@rem
@rem ##########################################################################

setlocal

set DIRNAME=%~dp0
if "%DIRNAME%"=="" set DIRNAME=.\
set APP_BASE_NAME=%~n0
set APP_HOME=%DIRNAME%

set DEFAULT_JVM_OPTS="-Xmx64m" "-Xms64m"

@rem Find java.exe
if defined JAVA_HOME goto findJavaFromJavaHome
set JAVA_EXE=java.exe
%JAVA_EXE% -version >NUL 2>&1
if %ERRORLEVEL% equ 0 goto execute
echo.
echo ERROR: JAVA_HOME is not set and no 'java' command could be found in your PATH.
echo Install Temurin/Microsoft OpenJDK 17 and re-run.
goto fail

:findJavaFromJavaHome
set JAVA_HOME=%JAVA_HOME:"=%
set JAVA_EXE=%JAVA_HOME%/bin/java.exe
if exist "%JAVA_EXE%" goto execute
echo ERROR: JAVA_HOME is set to an invalid directory: %JAVA_HOME%
goto fail

:execute
set CLASSPATH=%APP_HOME%gradle\wrapper\gradle-wrapper.jar

@rem One-time wrapper jar bootstrap
if not exist "%CLASSPATH%" (
    echo gradle-wrapper.jar missing. Running bootstrap-gradle.ps1 ...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%APP_HOME%scripts\bootstrap-gradle.ps1"
    if errorlevel 1 goto fail
)

"%JAVA_EXE%" %DEFAULT_JVM_OPTS% %JAVA_OPTS% %GRADLE_OPTS% "-Dorg.gradle.appname=%APP_BASE_NAME%" -classpath "%CLASSPATH%" org.gradle.wrapper.GradleWrapperMain %*

if "%ERRORLEVEL%"=="0" goto end
:fail
exit /b 1

:end
exit /b 0
