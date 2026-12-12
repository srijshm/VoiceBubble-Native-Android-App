package com.srinath.voicebubble.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.srinath.voicebubble.VoiceBubbleApp
import com.srinath.voicebubble.util.PermissionHelper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_LOCKED_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            return
        }

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val app = context.applicationContext as VoiceBubbleApp
                val settings = app.settingsRepository.getCurrent()
                if (settings.startOnBoot &&
                    PermissionHelper.hasOverlayPermission(context) &&
                    PermissionHelper.hasMicrophonePermission(context)
                ) {
                    FloatingBubbleService.start(context.applicationContext)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
