/*
 * Copyright (C) 2026 Melo Project
 *
 * Licensed under the GNU General Public License, version 3 or later.
 * You may obtain a copy of the License at
 *
 *      https://www.gnu.org/licenses/gpl-3.0.html
 */
package `in`.melo.presentation.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.util.lerp
import `in`.melo.data.AppIcon
import `in`.melo.presentation.utils.LocalReducedMotion
import `in`.melo.ui.theme.LocalMeloDarkTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.min
import kotlin.math.sin

// Zenith Music: the Z and its note on the logo's 120-unit grid, cropped to their box
// (x 34..100, y 20..86): x runs across the mark from 0 to 1, y down from its top.
private fun gx(x: Float) = (x - 34f) / 66f
private fun gy(y: Float) = (y - 20f) / 66f
private val ZPoints = floatArrayOf(gx(38f), gy(38f), gx(74f), gy(38f), gx(42f), gy(82f), gx(82f), gy(82f))
private const val ZStroke = 8f / 66f
private const val NoteStroke = 3f / 66f
private const val MarkAspect = 1f

// The share of the canvas the resting mark fills; the rest is room for the peaks to stretch into.
private const val Headroom = 0.84f
private const val BounceSeconds = 0.92f

/**
 * Melo's M, coloured like the icon on the home screen. It doubles as the pull-to-refresh
 * indicator: the peaks stretch up and a light sweeps across as you pull, they rise and fall in turn
 * like a level meter while a refresh runs, and they spring back to rest with one last gleam.
 */
@Composable
fun MeloMark(
    refreshing: Boolean,
    pullFraction: () -> Float,
    animate: Boolean,
    height: Dp,
    modifier: Modifier = Modifier,
    contentDescription: String? = null,
) {
    val context = LocalContext.current
    val icon by remember(context) { AppIcon.live(context) }.collectAsState()
    val dark = LocalMeloDarkTheme.current
    val (top, bottom) = (icon ?: AppIcon.Default).let { if (dark) it.markDark else it.markLight }
    val reduced = LocalReducedMotion.current || !animate

    val clock = remember { mutableFloatStateOf(0f) }
    var bouncing by remember { mutableStateOf(false) }
    val released = remember { floatArrayOf(1f, 1f) }
    val settle = remember { Animatable(1f) }
    val gleam = remember { Animatable(-1f) }

    LaunchedEffect(refreshing, reduced) {
        if (reduced) {
            bouncing = false
            settle.snapTo(1f)
        } else if (refreshing) {
            settle.snapTo(1f)
            bouncing = true
            val start = withFrameNanos { it }
            while (true) {
                clock.floatValue = (withFrameNanos { it } - start) / 1_000_000_000f
            }
        } else if (bouncing) {
            released[0] = peakHeight(clock.floatValue, 0f)
            released[1] = peakHeight(clock.floatValue, PI.toFloat())
            bouncing = false
            settle.snapTo(0f)
            launch {
                gleam.snapTo(0f)
                gleam.animateTo(1f, tween(900, easing = FastOutSlowInEasing))
                gleam.snapTo(-1f)
            }
            settle.animateTo(1f, spring(dampingRatio = 0.42f, stiffness = 260f))
        }
    }
    // One gleam whenever the mark comes into view.
    LaunchedEffect(reduced) {
        if (reduced) return@LaunchedEffect
        delay(280)
        gleam.snapTo(0f)
        gleam.animateTo(1f, tween(1100, easing = FastOutSlowInEasing))
        gleam.snapTo(-1f)
    }

    val semantics = if (contentDescription != null) {
        Modifier.clearAndSetSemantics { this.contentDescription = contentDescription; heading() }
    } else {
        Modifier.clearAndSetSemantics {}
    }
    Canvas(
        modifier
            .height(height)
            .aspectRatio(Headroom / MarkAspect)
            .then(semantics),
    ) {
        val w = size.width
        val base = size.height
        val pull = if (reduced || bouncing) 0f else pullFraction().coerceIn(0f, 1f)
        val (left, right) = when {
            reduced -> 1f to 1f
            bouncing -> peakHeight(clock.floatValue, 0f) to peakHeight(clock.floatValue, PI.toFloat())
            settle.isRunning -> lerp(released[0], 1f, settle.value) to lerp(released[1], 1f, settle.value)
            else -> (1f + 0.16f * (pull * 1.6f).coerceIn(0f, 1f)) to
                (1f + 0.16f * (pull * 1.6f - 0.6f).coerceIn(0f, 1f))
        }
        val sweep = when {
            gleam.value >= 0f -> gleam.value
            bouncing -> (clock.floatValue / 1.4f) % 1f
            pull > 0f -> pull
            else -> -1f
        }
        val alpha = if (reduced && refreshing) 0.6f else 1f
        val markTop = base - w * MarkAspect
        val fill = Brush.verticalGradient(
            listOf(top.copy(alpha = alpha), bottom.copy(alpha = alpha)),
            startY = markTop,
            endY = base,
        )
        val shine = if (sweep in 0f..1f) {
            val x = lerp(-0.45f, 1.45f, sweep) * w
            Brush.linearGradient(
                0f to Color.Transparent,
                0.5f to Color.White.copy(alpha = if (dark) 0.62f else 0.4f),
                1f to Color.Transparent,
                start = Offset(x - w * 0.22f, base),
                end = Offset(x + w * 0.22f, markTop),
            )
        } else null
        // The Z and the note take the M's two peaks' turns: they stretch and bounce one after the other.
        fun y(unit: Float, stretch: Float) = base - (MarkAspect - unit) * w * stretch
        val z = Path().apply {
            moveTo(ZPoints[0] * w, y(ZPoints[1], left))
            for (i in 1 until ZPoints.size / 2) lineTo(ZPoints[i * 2] * w, y(ZPoints[i * 2 + 1], left))
        }
        val zStroke = Stroke(width = ZStroke * w, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawPath(z, fill, style = zStroke)
        if (shine != null) drawPath(z, shine, style = zStroke)
        val headCenter = Offset(gx(84f) * w, y(gy(48f), right))
        val stem = Path().apply {
            moveTo(gx(89f) * w, y(gy(48f), right))
            lineTo(gx(89f) * w, y(gy(30f), right))
            quadraticTo(gx(89f) * w, y(gy(34f), right), gx(93f) * w, y(gy(37f), right))
        }
        val noteStroke = Stroke(width = NoteStroke * w, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawCircle(fill, radius = gx(39f) * w, center = headCenter)
        drawPath(stem, fill, style = noteStroke)
        if (shine != null) {
            drawCircle(shine, radius = gx(39f) * w, center = headCenter)
            drawPath(stem, shine, style = noteStroke)
        }
    }
}

/** How tall a peak stands mid-refresh: the two alternate, easing in over the first moment. */
private fun peakHeight(seconds: Float, phase: Float): Float {
    val swing = 0.5f + 0.5f * sin(2f * PI.toFloat() * seconds / BounceSeconds + phase)
    return 1f - 0.34f * swing * min(1f, seconds / 0.3f)
}
