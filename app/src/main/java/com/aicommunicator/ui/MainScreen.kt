package com.aicommunicator.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.aicommunicator.ui.components.LanguageDropdown
import com.aicommunicator.ui.components.MicButton
import com.aicommunicator.ui.components.ResultView
import com.aicommunicator.viewmodel.TranslatorViewModel
import com.aicommunicator.viewmodel.TranslatorViewModel.Phase

@Composable
fun MainScreen(viewModel: TranslatorViewModel) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(
                    Brush.verticalGradient(
                        listOf(
                            MaterialTheme.colorScheme.background,
                            MaterialTheme.colorScheme.surface,
                        )
                    )
                )
                .padding(20.dp)
        ) {
            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Header()
                if (!state.modelsReady) DownloadBanner(state.downloadProgress, state.downloadLabel)

                LanguageRow(
                    input = state.inputLanguage,
                    output = state.outputLanguage,
                    onInputChange = viewModel::setInputLanguage,
                    onOutputChange = viewModel::setOutputLanguage,
                    onSwap = viewModel::swapLanguages,
                )

                ResultView(
                    label = "You said",
                    text = state.inputText.ifBlank { "—" },
                    accent = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.fillMaxWidth(),
                )

                ResultView(
                    label = "Translation",
                    text = state.outputText.ifBlank { "—" },
                    accent = MaterialTheme.colorScheme.secondary,
                    modifier = Modifier.fillMaxWidth(),
                    trailing = {
                        IconButton(onClick = viewModel::replayOutput, enabled = state.outputText.isNotBlank()) {
                            Icon(Icons.Filled.VolumeUp, contentDescription = "Play audio")
                        }
                    },
                )

                Spacer(Modifier.weight(1f))

                MicButton(
                    isListening = state.phase == Phase.Listening,
                    enabled = state.modelsReady,
                    onClick = viewModel::toggleListening,
                )

                StatusText(state.phase, state.errorMessage)
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}

@Composable
private fun Header() {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = "AI Communicator",
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.primary,
        )
        Text(
            text = "Offline · Private · Multilingual",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun DownloadBanner(progress: Float, label: String) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MaterialTheme.colorScheme.primaryContainer)
            .padding(12.dp),
    ) {
        Text(label.ifBlank { "Preparing offline models…" }, style = MaterialTheme.typography.labelLarge)
        Spacer(Modifier.height(8.dp))
        LinearProgressIndicator(
            progress = { progress.coerceIn(0f, 1f) },
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun LanguageRow(
    input: com.aicommunicator.domain.model.AppLanguage,
    output: com.aicommunicator.domain.model.AppLanguage,
    onInputChange: (com.aicommunicator.domain.model.AppLanguage) -> Unit,
    onOutputChange: (com.aicommunicator.domain.model.AppLanguage) -> Unit,
    onSwap: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        LanguageDropdown(label = "From", selected = input, onSelected = onInputChange, modifier = Modifier.weight(1f))
        IconButton(onClick = onSwap) {
            Icon(Icons.Filled.SwapHoriz, contentDescription = "Swap languages")
        }
        LanguageDropdown(label = "To", selected = output, onSelected = onOutputChange, modifier = Modifier.weight(1f))
    }
}

@Composable
private fun StatusText(phase: Phase, errorMessage: String?) {
    val (text, color) = when {
        errorMessage != null -> errorMessage to MaterialTheme.colorScheme.error
        phase == Phase.Listening -> "Listening…" to MaterialTheme.colorScheme.primary
        phase == Phase.Translating -> "Translating…" to MaterialTheme.colorScheme.secondary
        phase == Phase.Speaking -> "Speaking…" to MaterialTheme.colorScheme.tertiary
        else -> "Tap the mic to start" to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Text(text = text, style = MaterialTheme.typography.bodyMedium, color = color)
}
