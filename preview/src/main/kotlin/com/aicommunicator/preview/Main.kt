package com.aicommunicator.preview

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState

fun main() = application {
    Window(
        onCloseRequest = ::exitApplication,
        title = "AI Communicator (Compose Desktop preview)",
        state = rememberWindowState(size = DpSize(420.dp, 820.dp)),
    ) {
        AppTheme { PreviewScreen() }
    }
}

@Composable
private fun AppTheme(content: @Composable () -> Unit) {
    val scheme = if (isSystemInDarkTheme()) {
        darkColorScheme(
            primary = Color(0xFF60A5FA),
            secondary = Color(0xFFA78BFA),
            background = Color(0xFF0F172A),
        )
    } else {
        lightColorScheme(
            primary = Color(0xFF2563EB),
            secondary = Color(0xFF7C3AED),
            background = Color(0xFFF8FAFC),
        )
    }
    MaterialTheme(colorScheme = scheme, content = content)
}
