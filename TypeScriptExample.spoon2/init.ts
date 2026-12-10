/**
 * Moves the focused window to the left or right half of its screen, or makes it fill the screen.
 *
 * This is the template's example of a Spoon written in TypeScript. `init.ts` is its source, and
 * `npm run build` compiles it to the `init.js` that Hammerspoon 2 runs, and writes the
 * `init.d.ts` that gives configs written in TypeScript its types. Edit `init.ts`, never
 * `init.js`, and run `npm run build` before you commit.
 *
 * @example
 * hs.spoons.use("TypeScriptExample", {
 *     hotkeys: "default",
 * })
 *
 * // or, configured:
 * hs.spoons.use("TypeScriptExample", {
 *     config: { gap: 8, duration: 0 },
 *     hotkeys: { left: [["cmd", "alt"], "left"], right: [["cmd", "alt"], "right"] },
 * })
 */

/** Where moveTo() can put a window */
type Place = "left" | "right" | "full"

const spoon = {
    /**
     * Points of space to leave around the window, and between the two halves of the screen.
     */
    gap: 0,

    /**
     * Seconds each move is animated over. `0` moves windows straight away.
     */
    duration: 0.2,

    bindings: {
        /** Moves the focused window to the left half of its screen. */
        left: () => moveTo("left"),
        /** Moves the focused window to the right half of its screen. */
        right: () => moveTo("right"),
        /** Makes the focused window fill its screen. */
        full: () => moveTo("full"),
    },

    // `satisfies` checks each hotkey's shape, and keeps them typed as hotkeys, so users can pass
    // them to bindHotkeys() themselves
    defaultHotkeys: {
        left: [["cmd", "alt", "ctrl"], "left"],
        right: [["cmd", "alt", "ctrl"], "right"],
        full: [["cmd", "alt", "ctrl"], "up"],
    } satisfies Record<string, HSSpoonHotkey>,

    moveTo,
}

/**
 * Moves the focused window to the left or right half of its screen, or makes it fill the
 * screen, leaving `gap` points around it.
 * @param place `"left"`, `"right"` or `"full"`
 * @returns Whether there was a focused window, and it moved
 */
function moveTo(place: Place): boolean {
    const win = hs.window.focusedWindow()
    const screen = win?.screen
    if (!win || !screen) return false

    const { x, y, w, h } = screen.frame
    const gap = spoon.gap
    const width = place === "full" ? w - 2 * gap : (w - 3 * gap) / 2
    const left = place === "right" ? x + 2 * gap + width : x + gap
    return win.moveAndResize(new HSRect(left, y + gap, width, h - 2 * gap), spoon.duration)
}

export = spoon
