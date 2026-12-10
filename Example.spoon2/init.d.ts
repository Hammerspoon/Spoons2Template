/**
 * Shows a reminder to take a break every so often.
 *
 * Once started, it shows an alert with `message` every `interval` minutes. The `remind` hotkey
 * shows one straight away, and `toggle` starts or stops the reminders. When your config is
 * reloaded, it remembers when the next reminder was due, so reloading doesn't restart the wait.
 *
 * This is the template's example Spoon. Copy it, rename it and make it your own: it has the
 * parts most Spoons have (settings, hotkey actions, `start()`, `stop()` and `shutdown()`), laid
 * out the way this repository's README, docs and lint tooling expect.
 *
 * @example
 * hs.spoons.use("Example", {
 *     hotkeys: "default",
 *     start: true,
 * })
 *
 * // or, configured:
 * hs.spoons.use("Example", {
 *     config: { message: "Stand up and stretch!", interval: 45 },
 *     hotkeys: { remind: [["cmd", "alt", "ctrl"], "b"] },
 *     start: true,
 * })
 */
declare const _exports: {
    /**
     * The text of each reminder.
     * @type {string}
     */
    message: string;
    /**
     * Minutes between reminders.
     * @type {number}
     */
    interval: number;
    /**
     * Seconds each reminder stays on screen.
     * @type {number}
     */
    duration: number;
    bindings: {
        /** Shows a reminder now. */
        remind: {
            pressed: () => {
                /**
                 * The text of each reminder.
                 * @type {string}
                 */
                message: string;
                /**
                 * Minutes between reminders.
                 * @type {number}
                 */
                interval: number;
                /**
                 * Seconds each reminder stays on screen.
                 * @type {number}
                 */
                duration: number;
                bindings: {
                    /** Shows a reminder now. */
                    remind: {
                        pressed: () => /*elided*/ any;
                        message: string;
                    };
                    /** Starts the reminders if they're stopped, or stops them if they're running. */
                    toggle: {
                        pressed: () => /*elided*/ any;
                        message: string;
                    };
                };
                /**
                 * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
                 * @satisfies {Record<string, HSSpoonHotkey>}
                 */
                defaultHotkeys: {
                    remind: [string[], string];
                    toggle: [string[], string];
                };
                remind: typeof remind;
                toggle: typeof toggle;
                isRunning: typeof isRunning;
                start: typeof start;
                stop: typeof stop;
                shutdown: typeof shutdown;
            };
            message: string;
        };
        /** Starts the reminders if they're stopped, or stops them if they're running. */
        toggle: {
            pressed: () => {
                /**
                 * The text of each reminder.
                 * @type {string}
                 */
                message: string;
                /**
                 * Minutes between reminders.
                 * @type {number}
                 */
                interval: number;
                /**
                 * Seconds each reminder stays on screen.
                 * @type {number}
                 */
                duration: number;
                bindings: {
                    /** Shows a reminder now. */
                    remind: {
                        pressed: () => any;
                        message: string;
                    };
                    /** Starts the reminders if they're stopped, or stops them if they're running. */
                    toggle: {
                        pressed: () => any;
                        message: string;
                    };
                };
                /**
                 * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
                 * @satisfies {Record<string, HSSpoonHotkey>}
                 */
                defaultHotkeys: {
                    remind: [string[], string];
                    toggle: [string[], string];
                };
                remind: typeof remind;
                toggle: typeof toggle;
                isRunning: typeof isRunning;
                start: typeof start;
                stop: typeof stop;
                shutdown: typeof shutdown;
            };
            message: string;
        };
    };
    /**
     * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
     * @satisfies {Record<string, HSSpoonHotkey>}
     */
    defaultHotkeys: {
        remind: [string[], string];
        toggle: [string[], string];
    };
    remind: typeof remind;
    toggle: typeof toggle;
    isRunning: typeof isRunning;
    start: typeof start;
    stop: typeof stop;
    shutdown: typeof shutdown;
};
export = _exports;
declare const example: {
    /**
     * The text of each reminder.
     * @type {string}
     */
    message: string;
    /**
     * Minutes between reminders.
     * @type {number}
     */
    interval: number;
    /**
     * Seconds each reminder stays on screen.
     * @type {number}
     */
    duration: number;
    bindings: {
        /** Shows a reminder now. */
        remind: {
            pressed: () => /*elided*/ any;
            message: string;
        };
        /** Starts the reminders if they're stopped, or stops them if they're running. */
        toggle: {
            pressed: () => /*elided*/ any;
            message: string;
        };
    };
    /**
     * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
     * @satisfies {Record<string, HSSpoonHotkey>}
     */
    defaultHotkeys: {
        remind: [string[], string];
        toggle: [string[], string];
    };
    remind: typeof remind;
    toggle: typeof toggle;
    isRunning: typeof isRunning;
    start: typeof start;
    stop: typeof stop;
    shutdown: typeof shutdown;
};
/**
 * Shows a reminder now, without changing when the next one is due.
 * @returns {typeof example} The Spoon, so calls can be chained
 */
declare function remind(): typeof example;
/**
 * Starts the reminders if they're stopped, or stops them if they're running.
 * @returns {typeof example} The Spoon, so calls can be chained
 */
declare function toggle(): typeof example;
/**
 * Whether the reminders are running.
 * @returns {boolean} `true` if `start()` has been called, and `stop()` hasn't since
 */
declare function isRunning(): boolean;
/**
 * Starts the reminders. The first is due `interval` minutes from now, or, just after a config
 * reload, when it was due before the reload. Does nothing if they're already running.
 * @returns {typeof example} The Spoon, so calls can be chained
 */
declare function start(): typeof example;
/**
 * Stops the reminders. Does nothing if they aren't running.
 * @returns {typeof example} The Spoon, so calls can be chained
 */
declare function stop(): typeof example;
/**
 * Called by Hammerspoon 2 when your config is reloaded or it quits. It doesn't need to stop the
 * timer, since Hammerspoon 2 stops every timer itself. It saves when the next reminder was due,
 * for `start()` to pick up after a reload.
 * @param {string} reason `"reload"` or `"quit"`
 */
declare function shutdown(reason: string): void;

// Adds Example to hs.spoons, for configs written in TypeScript. Generated by tools/build.js.
declare global {
    interface HSSpoons { "Example": HSSpoonOf<typeof _exports> }
    namespace hs.spoons { const Example: HSSpoons["Example"] }
}
