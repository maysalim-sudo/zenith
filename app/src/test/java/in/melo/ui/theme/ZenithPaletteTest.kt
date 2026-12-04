/*
 * Copyright (C) 2026 Zenith Music, a fork of Melo
 *
 * Licensed under the GNU General Public License, version 3 or later.
 * You may obtain a copy of the License at
 *
 *      https://www.gnu.org/licenses/gpl-3.0.html
 */
package `in`.melo.ui.theme

import androidx.compose.ui.graphics.Color
import `in`.melo.data.AppIcon
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ZenithPaletteTest {
    @Test
    fun defaultIsZenith() {
        assertEquals(AppIcon.ZENITH, AppIcon.Default)
    }

    @Test
    fun threeThemes() {
        assertEquals(listOf(AppIcon.ZENITH, AppIcon.NIGHT_SKY, AppIcon.SOLAR), AppIcon.entries.toList())
    }

    @Test
    fun accentReadable() {
        for (icon in AppIcon.entries) {
            val p = icon.palette
            val dark = contrast(p.accentDark, p.background)
            val light = contrast(p.accentLight, Color.White)
            assertTrue("$icon accent on its background: $dark", dark >= 4.5)
            assertTrue("$icon light accent on white: $light", light >= 4.5)
            assertEquals("$icon surface ladder", 4, p.surfaceLadder.size)
        }
    }

    @Test
    fun specColours() {
        assertEquals(Color(0xFF4FD1C5), AppIcon.ZENITH.palette.accentDark)
        assertEquals(Color(0xFF07090A), AppIcon.ZENITH.palette.background)
        assertEquals(Color(0xFFB9A6FF), AppIcon.NIGHT_SKY.palette.accentDark)
        assertEquals(Color(0xFF0A0718), AppIcon.NIGHT_SKY.palette.background)
        assertEquals(Color(0xFFFFB86B), AppIcon.SOLAR.palette.accentDark)
        assertEquals(Color(0xFF0D0A08), AppIcon.SOLAR.palette.background)
    }

    @Test
    fun glassTintStillApplies() {
        val base = AppIcon.NIGHT_SKY.palette.glassBase
        val plain = `in`.melo.ui.glass.glassFill(true, 0.5f, base = base)
        val tinted = `in`.melo.ui.glass.glassFill(true, 0.5f, tint = Color(0xFFFF0000), base = base)
        assertNotEquals(plain, tinted)
        assertNotEquals(`in`.melo.ui.glass.glassFill(true, 0.5f), plain)
    }
}
