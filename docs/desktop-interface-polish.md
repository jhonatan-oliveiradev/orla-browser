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
