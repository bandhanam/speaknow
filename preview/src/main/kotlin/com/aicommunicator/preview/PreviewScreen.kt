package com.aicommunicator.preview

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private enum class Phase { Idle, Listening, Translating, Speaking }

@Composable
fun PreviewScreen() {
    var inputLang by remember { mutableStateOf(PreviewLanguage.ENGLISH) }
    var outputLang by remember { mutableStateOf(PreviewLanguage.HINDI) }
    var inputText by remember { mutableStateOf("") }
    var outputText by remember { mutableStateOf("") }
    var phase by remember { mutableStateOf(Phase.Idle) }
    var listenJob by remember { mutableStateOf<Job?>(null) }
    val scope = rememberCoroutineScope()

    fun runPipeline() {
        listenJob?.cancel()
        listenJob = scope.launch {
            phase = Phase.Listening
            inputText = ""
            outputText = ""
            FakeTranslator.listen()
            inputText = FakeTranslator.sampleFor(inputLang)

            phase = Phase.Translating
            val translated = FakeTranslator.translate(inputText, inputLang, outputLang)
            outputText = translated

            phase = Phase.Speaking
            FakeTranslator.speak(translated)

            phase = Phase.Idle
        }
    }

    fun stop() {
        listenJob?.cancel()
        phase = Phase.Idle
    }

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
                PreviewBanner()

                LanguageRow(
                    input = inputLang,
                    output = outputLang,
                    onInputChange = { inputLang = it },
                    onOutputChange = { outputLang = it },
                    onSwap = {
                        val tmp = inputLang
                        inputLang = outputLang
                        outputLang = tmp
                    },
                )

                ResultCard(
                    label = "You said",
                    text = inputText.ifBlank { "—" },
                    accent = MaterialTheme.colorScheme.primary,
                )

                ResultCard(
                    label = "Translation",
                    text = outputText.ifBlank { "—" },
                    accent = MaterialTheme.colorScheme.secondary,
                    trailing = {
                        IconButton(
                            onClick = {
                                if (outputText.isNotBlank()) scope.launch {
                                    phase = Phase.Speaking
                                    FakeTranslator.speak(outputText)
                                    phase = Phase.Idle
                                }
                            },
                            enabled = outputText.isNotBlank(),
                        ) { Icon(Icons.Filled.VolumeUp, contentDescription = "Play audio") }
                    },
                )

                Spacer(Modifier.weight(1f))

                MicButton(
                    isListening = phase == Phase.Listening,
                    onClick = { if (phase == Phase.Listening) stop() else runPipeline() },
                )

                StatusText(phase)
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
private fun PreviewBanner() {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MaterialTheme.colorScheme.tertiaryContainer)
            .padding(12.dp),
    ) {
        Text(
            "Compose Desktop preview — uses a fake pipeline. The real app runs the offline Vosk + NLLB stack on Android.",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onTertiaryContainer,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LanguageRow(
    input: PreviewLanguage,
    output: PreviewLanguage,
    onInputChange: (PreviewLanguage) -> Unit,
    onOutputChange: (PreviewLanguage) -> Unit,
    onSwap: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        LanguageDropdown("From", input, onInputChange, Modifier.weight(1f))
        IconButton(onClick = onSwap) {
            Icon(Icons.Filled.SwapHoriz, contentDescription = "Swap languages")
        }
        LanguageDropdown("To", output, onOutputChange, Modifier.weight(1f))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LanguageDropdown(
    label: String,
    selected: PreviewLanguage,
    onSelected: (PreviewLanguage) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { expanded = !expanded },
        modifier = modifier,
    ) {
        OutlinedTextField(
            value = selected.display,
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            modifier = Modifier.menuAnchor().fillMaxWidth(),
        )
        ExposedDropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            PreviewLanguage.entries.forEach { lang ->
                DropdownMenuItem(
                    text = { Text(lang.display) },
                    onClick = { onSelected(lang); expanded = false },
                )
            }
        }
    }
}

@Composable
private fun ResultCard(
    label: String,
    text: String,
    accent: Color,
    trailing: (@Composable () -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MaterialTheme.colorScheme.surface)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Spacer(
                Modifier
                    .height(14.dp)
                    .width(4.dp)
                    .background(accent, RoundedCornerShape(2.dp))
            )
            Spacer(Modifier.width(8.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.weight(1f),
            )
            trailing?.invoke()
        }
        Text(
            text = text,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun MicButton(isListening: Boolean, onClick: () -> Unit) {
    val transition = rememberInfiniteTransition(label = "pulse")
    val pulse by transition.animateFloat(
        initialValue = 1f,
        targetValue = if (isListening) 1.15f else 1f,
        animationSpec = infiniteRepeatable(tween(800), RepeatMode.Reverse),
        label = "pulse",
    )
    val scale by animateFloatAsState(if (isListening) pulse else 1f, label = "scale")

    Box(
        modifier = Modifier
            .size(96.dp)
            .scale(scale)
            .clip(CircleShape)
            .background(if (isListening) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary),
        contentAlignment = Alignment.Center,
    ) {
        IconButton(onClick = onClick) {
            Icon(
                imageVector = if (isListening) Icons.Filled.Stop else Icons.Filled.Mic,
                contentDescription = if (isListening) "Stop" else "Start listening",
                tint = Color.White,
                modifier = Modifier.size(40.dp),
            )
        }
    }
}

@Composable
private fun StatusText(phase: Phase) {
    val (text, color) = when (phase) {
        Phase.Listening -> "Listening…" to MaterialTheme.colorScheme.primary
        Phase.Translating -> "Translating…" to MaterialTheme.colorScheme.secondary
        Phase.Speaking -> "Speaking…" to MaterialTheme.colorScheme.tertiary
        Phase.Idle -> "Tap the mic to simulate the pipeline" to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Text(text = text, style = MaterialTheme.typography.bodyMedium, color = color)
    LaunchedEffect(phase) { /* no-op, ensures recomposition */ }
}
