# Desktop UI refinement

Use the existing desktop visual world: compact browser chrome, Lima/Lavanda/Areia/Oceano/Grafite, readable content and quiet motion. The landing page is a separate surface. Keep the Windows application's browsing model and privacy boundaries unchanged.

## Selects: first shared control

The NX Tools [NXSelect](https://github.com/jhonatan-oliveiradev/nx-tool-001/blob/main/packages/ui/src/components/ui/nx-select.tsx) is a React/Radix control in the private `@nx/ui` workspace. Orla's Tauri shell is HTML/CSS and vanilla JavaScript. This port takes its control hierarchy, compact variant, choice and focus states, constrained picker and fast entrance motion without adding React or copying a custom keyboard model.

Use `select.orla-select` in dialogs and `.orla-select--compact` alongside other chrome controls. Keep labels, values and disabled/required state on the real element. Preserve form submission and existing listeners. The styled picker is progressive enhancement; older runtimes and forced-colors keep the native menu. Preference for reduced motion removes transitions and picker animation. The browser profiles and bridge are untouched.

## Next pass

1. Audit Appearance, Quick Setup and tab/workspace menus for focus order, matching spacing and meaningful disabled/empty/permission states. Include 150–200% Windows scaling and Narrator checks.
2. Align dialog actions, button variants and input borders with the NX UI contract. Keep theme choice, CSS tokens and app syntax independent of framework.
3. Standardize sidebar and dock motion: avoid shifting the active page unexpectedly, keep keyboard focus visible and verify reduced-motion paths.
4. Only introduce new reusable patterns after checking whether NX UI already has them. When a new pattern is needed, document its keyboard, visual and state contract so its web and desktop variants can stay aligned.

## Pilot audit and order of work

| Priority | Evidence and decision | Acceptance check |
| --- | --- | --- |
| P0 | **Trusted chrome and dialogs.** The address field and tool strip do not yet make the security/origin boundary clear. An app alert, a webpage JavaScript dialog, and a permission or certificate warning are different surfaces. Keep trusted origin separate and do not restyle certificate, OS or permission UI as a website message. | A website cannot choose the origin label, change the dialog kind or borrow the app's branding to imply a privileged action. |
| P1 | **Toolbar at narrow widths.** The address field visually wraps after tool buttons at 620 CSS px while its keyboard order remains earlier. Reduce peer icon buttons, keep address and new tab primary, and move secondary utilities into named overflow. | Browser chrome remains usable when undocked at 150% and 200% on Windows. Tab order matches visual order and always reaches the URL field. |
| P1 | **First use.** Quick setup and importing favorites are separate starts. Offer a skippable path: import with preview/undo, plain explanation of what will not move, then a short choice about how to browse. Dense layout and search provider setup can wait. | No automatic import and no impression that credentials were copied. Trying Orla without importing is one clear action. |
| P1 | **Cross-profile tab movement.** A loaded tab is closed and recreated when its destination has another profile. Show that in the action rather than implying all state survives. This round labels destination and announces the risk before confirming. | Choosing another profile shows a clear warning, choosing the same profile does not, and a keyboard user can dismiss the dialog back to the tab. |
| P1 | **Status and errors.** A global status region is populated while hidden, which can prevent announcements. Use an existing live region and actionable inline errors, not a modal for routine status. | Error reachability and status announcements are verified with Narrator, not inferred from the DOM alone. |
| P2 | **Motion and surfaces.** Reuse the existing reserved motion, retain recognition of Lima/Areia/etc., and avoid repeated entrances or decorative blur. This round standardizes dialog states rather than redesigning the landing page. | Motion reduction is respected; controls and bottom actions remain reachable with keyboard and at short viewport heights. |

### Better alerts, two separate tracks

- For Orla-owned UI, use an NX UI-style confirmation only when the user needs to decide something consequential. Keep routine success in a persistent live/status region and field errors beside the affected input.
- A webpage's `alert`, `confirm`, `prompt` or `beforeunload` can use a WebView2-hosted appearance via its documented script-dialog event, but that is a separate security and compatibility slice. The chrome must clearly identify the requesting origin from the native event, use plain text for site-supplied content, and avoid stealing focus from the active tab. Verify dismiss/cancel defaults, after-navigation requests, private windows, and abusive repeated prompts before replacing the default. This PR does not override website dialogs, TLS warnings, or OS security prompts.

References: [WebView2 script dialog event arguments](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2scriptdialogopeningeventargs?view=webview2-1.0.2903.40) and [WAI modal dialog focus and keyboard pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

### Windows acceptance checklist for this round

1. On a Windows test profile, use a restored browser window with display scaling at 150%, then 200%. Open Appearance with the keyboard, confirm Narrator announces the dialog and selected palette, reach **Concluir** and press Enter. Focus returns to Appearance in the toolbar.
2. In Quick Setup, confirm Narrator reads the two group names, the five field names and the allowed sidebar width. Use Tab through the form, Escape and reopen. The footer remains visible and the body scrolls independently. Ensure a late dismissal doesn't steal focus from another control.
3. On a tab, use Shift+F10. The first available organizing action receives focus, «Abrir lado a lado» is present once, and Escape returns to the tab. Try a disposable site in two profiles to hear the reload warning before moving.
4. Repeat with Windows contrast themes and reduced motion. Chromium tests at equivalent viewport sizes help catch obvious layout and focus regressions, but do not replace Narrator or native WebView2 integration testing.

## Follow-up: compact chrome, feedback, first-use entry

- Compact mode keeps the editable address and new tab in the main row. **Mais ferramentas** reveals the original secondary controls in a second row, without cloning or drawing over the native page. Escape restores focus to the disclosure; resizing keeps focus on a moved tool.
- App errors and address validation have a visual notice in the browser chrome and a separate, persistent live region. Validation announces the error without using a WebView tooltip or taking the user's focus. Dismissing a focused notice returns to its originating input when possible.
- **Primeiros passos** is optional and collapsed by default. Bookmark import still uses the existing local file chooser, preview, explicit confirmation and undo. Search remains usable without onboarding. No password import.
- Website-script dialogs are a separate native integration. Keep the current implementation until ownership/origin, background tabs, cancel/timeout/navigation, beforeunload and Windows accessibility are validated. Do not replace permission, certificate or system dialogs as part of visual polish.
