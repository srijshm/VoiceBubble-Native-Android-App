package com.srinath.voicebubble

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.srinath.voicebubble.service.FloatingBubbleService
import com.srinath.voicebubble.ui.VoiceBubbleViewModel
import com.srinath.voicebubble.ui.screens.HistoryScreen
import com.srinath.voicebubble.ui.screens.HomeScreen
import com.srinath.voicebubble.ui.screens.SettingsScreen
import com.srinath.voicebubble.ui.screens.StatsScreen
import com.srinath.voicebubble.ui.theme.CanvasWhite
import com.srinath.voicebubble.ui.theme.IndigoPrimary
import com.srinath.voicebubble.ui.theme.IndigoSoft
import com.srinath.voicebubble.ui.theme.SlateMuted
import com.srinath.voicebubble.ui.theme.VoiceBubbleTheme
import com.srinath.voicebubble.util.PermissionHelper

private enum class AppTab { HOME, HISTORY, SETTINGS }

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            VoiceBubbleTheme {
                VoiceBubbleRoot()
            }
        }
    }
}

@Composable
private fun VoiceBubbleRoot(vm: VoiceBubbleViewModel = viewModel()) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val settings by vm.settings.collectAsStateWithLifecycle()
    val history by vm.history.collectAsStateWithLifecycle()
    val stats by vm.stats.collectAsStateWithLifecycle()
    val isBubbleRunning by vm.isBubbleRunning.collectAsStateWithLifecycle()
    val isBubbleListening by vm.isBubbleListening.collectAsStateWithLifecycle()

    var permissions by remember { mutableStateOf(PermissionHelper.checkAll(context)) }
    var currentTab by rememberSaveable { mutableStateOf(AppTab.HOME) }
    var showingStats by rememberSaveable { mutableStateOf(false) }

    // Refresh permission states every time Srinath returns from Android Settings
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                permissions = PermissionHelper.checkAll(context)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val micLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        permissions = PermissionHelper.checkAll(context)
    }

    val notifLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        permissions = PermissionHelper.checkAll(context)
    }

    if (showingStats) {
        Scaffold(containerColor = CanvasWhite) { innerPadding ->
            Box(modifier = Modifier.padding(innerPadding)) {
                StatsScreen(
                    stats = stats,
                    typingSpeedWpm = settings.typingSpeedWpm,
                    onBack = { showingStats = false }
                )
            }
        }
        return
    }

    Scaffold(
        containerColor = CanvasWhite,
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                NavigationBarItem(
                    selected = currentTab == AppTab.HOME,
                    onClick = { currentTab = AppTab.HOME },
                    icon = { Icon(Icons.Rounded.Home, contentDescription = "Home") },
                    label = { Text("Home") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IndigoPrimary,
                        selectedTextColor = IndigoPrimary,
                        indicatorColor = IndigoSoft,
                        unselectedIconColor = SlateMuted,
                        unselectedTextColor = SlateMuted
                    )
                )
                NavigationBarItem(
                    selected = currentTab == AppTab.HISTORY,
                    onClick = { currentTab = AppTab.HISTORY },
                    icon = { Icon(Icons.Rounded.History, contentDescription = "History") },
                    label = { Text("History") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IndigoPrimary,
                        selectedTextColor = IndigoPrimary,
                        indicatorColor = IndigoSoft,
                        unselectedIconColor = SlateMuted,
                        unselectedTextColor = SlateMuted
                    )
                )
                NavigationBarItem(
                    selected = currentTab == AppTab.SETTINGS,
                    onClick = { currentTab = AppTab.SETTINGS },
                    icon = { Icon(Icons.Rounded.Settings, contentDescription = "Settings") },
                    label = { Text("Settings") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IndigoPrimary,
                        selectedTextColor = IndigoPrimary,
                        indicatorColor = IndigoSoft,
                        unselectedIconColor = SlateMuted,
                        unselectedTextColor = SlateMuted
                    )
                )
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding)) {
            when (currentTab) {
                AppTab.HOME -> HomeScreen(
                    permissions = permissions,
                    isBubbleRunning = isBubbleRunning,
                    isBubbleListening = isBubbleListening,
                    onToggleBubble = {
                        if (isBubbleRunning) {
                            FloatingBubbleService.stop(context)
                        } else {
                            FloatingBubbleService.start(context)
                        }
                    },
                    onOpenStats = { showingStats = true },
                    onRequestOverlay = { PermissionHelper.openOverlaySettings(context) },
                    onRequestMic = { micLauncher.launch(Manifest.permission.RECORD_AUDIO) },
                    onRequestNotifications = {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        } else {
                            PermissionHelper.openNotificationSettings(context)
                        }
                    },
                    onRequestAccessibility = { PermissionHelper.openAccessibilitySettings(context) }
                )

                AppTab.HISTORY -> HistoryScreen(
                    items = history,
                    onDeleteItem = vm::deleteHistoryItem,
                    onClearAll = vm::clearHistory
                )

                AppTab.SETTINGS -> SettingsScreen(
                    settings = settings,
                    onOpacityChange = vm::setBubbleOpacity,
                    onSizeChange = vm::setBubbleSizeDp,
                    onTypingSpeedChange = vm::setTypingSpeedWpm,
                    onAutoStopChange = vm::setAutoStopPauseMs,
                    onContinuousChange = vm::setContinuousListening,
                    onLivePreviewChange = vm::setShowLivePreview,
                    onSmartPunctuationChange = vm::setSmartPunctuation,
                    onStartOnBootChange = vm::setStartOnBoot,
                    onPreferOnDeviceChange = vm::setPreferOnDevice,
                    onOpenBatterySettings = { PermissionHelper.openBatteryOptimizationSettings(context) }
                )
            }
        }
    }
}
