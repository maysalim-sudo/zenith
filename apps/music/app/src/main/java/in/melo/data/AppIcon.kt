/*
 * Copyright (C) 2026 Melo Project
 *
 * Licensed under the GNU General Public License, version 3 or later.
 * You may obtain a copy of the License at
 *
 *      https://www.gnu.org/licenses/gpl-3.0.html
 */
package `in`.melo.data

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import `in`.melo.R
import `in`.melo.ui.theme.ZenithPalette
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * The icons Melo can wear on the home screen. Each is a launcher entry in the manifest pointing at
 * the main screen; exactly one is switched on at a time, and that one is the icon the launcher shows.
 *
 * Each icon also carries the colours of its M, so the mark inside the app and the glow behind an
 * empty Home match whichever icon is on the home screen.
 */
enum class AppIcon(
    private val entry: String,
    @param:DrawableRes @get:DrawableRes val preview: Int,
    @param:StringRes @get:StringRes val label: Int,
    /** The M's top and bottom colours on a dark background. */
    val markDark: Pair<Color, Color>,
    /** The M's top and bottom colours on a light background. */
    val markLight: Pair<Color, Color>,
    /** The glow behind Home when nothing is playing. */
    val ambient: Color,
    /** Zenith Music: the theme this icon brings with it. */
    val palette: ZenithPalette,
) {
    // Zenith Music: three themes replace Melo's five icon colours. The mark pairs run from the
    // Z's lighter top to the theme's accent (the second, which other screens borrow).
    ZENITH(
        "LauncherZenith", R.drawable.app_icon_preview_zenith, R.string.app_icon_zenith,
        markDark = Color(0xFFB2F0EA) to Color(0xFF4FD1C5),
        markLight = Color(0xFF0D9488) to Color(0xFF0F766E),
        ambient = ZenithPalette.Zenith.glow,
        palette = ZenithPalette.Zenith,
    ),
    NIGHT_SKY(
        "LauncherNightSky", R.drawable.app_icon_preview_night_sky, R.string.app_icon_night_sky,
        markDark = Color(0xFFE2D9FF) to Color(0xFFB9A6FF),
        markLight = Color(0xFF7C5CFF) to Color(0xFF5B3FD1),
        ambient = ZenithPalette.NightSky.glow,
        palette = ZenithPalette.NightSky,
    ),
    SOLAR(
        "LauncherSolar", R.drawable.app_icon_preview_solar, R.string.app_icon_solar,
        markDark = Color(0xFFFFE0B8) to Color(0xFFFFB86B),
        markLight = Color(0xFFD97706) to Color(0xFFB45309),
        ambient = ZenithPalette.Solar.glow,
        palette = ZenithPalette.Solar,
    );

    private fun component(context: Context) = ComponentName(context.packageName, "in.melo.$entry")

    companion object {
        /** The icon in the manifest that's on until another is chosen. */
        val Default = ZENITH

        private val live = MutableStateFlow<AppIcon?>(null)

        /** The icon on the home screen, updated the moment another is chosen. */
        fun live(context: Context): StateFlow<AppIcon?> {
            if (live.value == null) live.value = current(context)
            return live.asStateFlow()
        }

        private const val PREFS = "app_icon"
        private const val KEY_CHOSEN = "chosen"

        /** The icon chosen last: the launcher may still show the old one until the app is left. */
        fun current(context: Context): AppIcon {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_CHOSEN, null)
                ?.let { name -> entries.firstOrNull { it.name == name } }
                ?.let { return it }
            return onLauncher(context)
        }

        /** The icon the launcher is showing now. */
        private fun onLauncher(context: Context): AppIcon {
            val pm = context.packageManager
            entries.firstOrNull {
                pm.getComponentEnabledSetting(it.component(context)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
            }?.let { return it }
            return Default
        }

        /**
         * Chooses [icon]: the app takes its colours at once, and the home-screen icon follows when
         * the app goes to the background. Switching the launcher entry while the app is open would
         * make Android close every screen opened through the old entry, even with DONT_KILL_APP.
         */
        fun apply(context: Context, icon: AppIcon) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_CHOSEN, icon.name).apply()
            live.value = icon
        }

        /** Call once from Application.onCreate: puts the chosen icon on the launcher each time the app is left. */
        fun install(context: Context) {
            val app = context.applicationContext
            ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
                override fun onStop(owner: LifecycleOwner) = syncLauncher(app)
            })
        }

        /**
         * Puts the chosen icon on the home screen. The new entry goes on before the others go off,
         * so there's never a moment with no way into the app from the launcher.
         */
        private fun syncLauncher(context: Context) {
            val icon = current(context)
            if (icon == onLauncher(context)) return
            val pm = context.packageManager
            pm.setComponentEnabledSetting(
                icon.component(context),
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP,
            )
            entries.filter { it != icon }.forEach {
                pm.setComponentEnabledSetting(
                    it.component(context),
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP,
                )
            }
        }
    }
}
