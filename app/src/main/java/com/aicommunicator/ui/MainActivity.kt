package com.aicommunicator.ui

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.aicommunicator.AiCommunicatorApp
import com.aicommunicator.viewmodel.TranslatorViewModel

class MainActivity : ComponentActivity() {

    private val viewModel: TranslatorViewModel by viewModels {
        TranslatorViewModel.Factory((application as AiCommunicatorApp).container)
    }

    private val micPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { /* state surfaces in UI */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        micPermission.launch(Manifest.permission.RECORD_AUDIO)

        setContent { AppTheme { MainScreen(viewModel) } }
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
