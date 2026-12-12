package com.srinath.voicebubble.service

import android.accessibilityservice.AccessibilityService
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast

enum class InsertResult {
    INSERTED_AT_CURSOR,
    PASTED_AT_CURSOR,
    COPIED_FALLBACK
}

/**
 * Finds the currently focused editable field across WhatsApp, Gmail, Chrome, Word,
 * Google Docs, notes, and third-party apps, and inserts live dictated phrases right
 * at the cursor without overwriting existing text.
 */
class VoiceAccessibilityService : AccessibilityService() {

    private var lastFocusedEditableNode: AccessibilityNodeInfo? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        when (event.eventType) {
            AccessibilityEvent.TYPE_VIEW_FOCUSED,
            AccessibilityEvent.TYPE_VIEW_TEXT_SELECTION_CHANGED -> {
                val source = event.source ?: return
                if (source.isEditable && !source.isPassword) {
                    lastFocusedEditableNode = source
                }
            }
        }
    }

    override fun onInterrupt() = Unit

    override fun onDestroy() {
        if (instance === this) {
            instance = null
        }
        lastFocusedEditableNode = null
        super.onDestroy()
    }

    private fun findFocusedEditableNode(): AccessibilityNodeInfo? {
        // 1. Check active window input focus first
        rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.let { node ->
            if (node.isEditable && !node.isPassword) {
                node.refresh()
                return node
            }
        }

        // 2. Search across interactive windows (helpful when floating overlay is on screen)
        for (window in windows) {
            val root = window.root ?: continue
            val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
            if (focused != null && focused.isEditable && !focused.isPassword) {
                focused.refresh()
                return focused
            }
        }

        // 3. Fall back to the last tracked focused editable node if it is still refreshed & focused
        val cached = lastFocusedEditableNode
        if (cached != null && cached.refresh() && cached.isFocused && cached.isEditable && !cached.isPassword) {
            return cached
        }

        return null
    }

    private fun insertAtCursorInternal(rawText: String): InsertResult {
        // Preserve intentional leading/trailing newlines while stripping stray spaces
        val textToInsert = rawText.trim(' ', '\t')
        if (textToInsert.isEmpty()) return InsertResult.COPIED_FALLBACK

        val node = findFocusedEditableNode()
        if (node == null) {
            copyToClipboardAndToast(this, textToInsert, "No text box selected — copied, tap Paste")
            return InsertResult.COPIED_FALLBACK
        }

        // Handle hint text cleanly so placeholder text is never appended onto
        val existingText = if (node.isShowingHintText) "" else (node.text?.toString() ?: "")
        val rawStart = node.textSelectionStart
        val rawEnd = node.textSelectionEnd

        val hasValidSelection = rawStart in 0..existingText.length && rawEnd in 0..existingText.length
        val selStart = if (hasValidSelection) minOf(rawStart, rawEnd) else existingText.length
        val selEnd = if (hasValidSelection) maxOf(rawStart, rawEnd) else existingText.length

        val before = existingText.substring(0, selStart)
        val after = existingText.substring(selEnd)

        val startsWithPunctOrNewline = textToInsert.first() in setOf('\n', '.', ',', '?', '!', ':', ';', '।')
        val endsWithNewline = textToInsert.endsWith("\n")

        val needsLeadingSpace = before.isNotEmpty() &&
            !before.last().isWhitespace() &&
            !startsWithPunctOrNewline
        val needsTrailingSpace = after.isNotEmpty() &&
            !after.first().isWhitespace() &&
            !endsWithNewline

        val piece = buildString {
            if (needsLeadingSpace) append(' ')
            append(textToInsert)
            if (needsTrailingSpace) append(' ')
        }

        val combined = before + piece + after
        val newCursorPos = selStart + piece.length

        // Primary path: ACTION_SET_TEXT + restore cursor right after inserted text
        val setArgs = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, combined)
        }
        val setSucceeded = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, setArgs)
        if (setSucceeded) {
            val selArgs = Bundle().apply {
                putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, newCursorPos)
                putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, newCursorPos)
            }
            node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selArgs)
            return InsertResult.INSERTED_AT_CURSOR
        }

        // Secondary path: paste via clipboard (works great in Google Docs, Chrome editors, Word)
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("VoiceBubble", piece))
        val pasted = node.performAction(AccessibilityNodeInfo.ACTION_PASTE)
        if (pasted) {
            return InsertResult.PASTED_AT_CURSOR
        }

        // Safe fallback (for banking or locked fields that block accessibility input)
        copyToClipboardAndToast(this, textToInsert, "Copied, tap Paste")
        return InsertResult.COPIED_FALLBACK
    }

    companion object {
        @Volatile
        private var instance: VoiceAccessibilityService? = null

        private val mainHandler = Handler(Looper.getMainLooper())

        fun insertTextAtCursor(context: Context, text: String): InsertResult {
            val service = instance
            if (service == null) {
                copyToClipboardAndToast(context, text, "Copied, tap Paste")
                return InsertResult.COPIED_FALLBACK
            }
            return runCatching {
                service.insertAtCursorInternal(text)
            }.getOrElse {
                copyToClipboardAndToast(context, text, "Copied, tap Paste")
                InsertResult.COPIED_FALLBACK
            }
        }

        private fun copyToClipboardAndToast(context: Context, text: String, message: String) {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("VoiceBubble", text))
            mainHandler.post {
                Toast.makeText(context.applicationContext, message, Toast.LENGTH_SHORT).show()
            }
        }
    }
}
