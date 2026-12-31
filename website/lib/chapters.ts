/* Shared by the server (screenshot lookup) and the client scene, so it lives outside the client component. */
export const chapters = [
  { key: 'workspaces', name: 'Workspaces', title: 'One space for every project.', text: 'Open a new tab in Studio, then switch to Research without losing your place.' },
  { key: 'split', name: 'Split view', title: 'Compare without switching.', text: 'Put the spec beside the preview and drag the divider to make room.' },
  { key: 'capture', name: 'Capture & color', title: 'Take a sample from the page.', text: 'Capture the full page or copy a color as HEX, RGB, HSL or OKLCH.' },
  { key: 'sessions', name: 'Saved sessions', title: 'Pick up where you left off.', text: 'Reopen a set of tabs on this device, or export a copy as JSON.' },
  { key: 'search', name: 'Tab search', title: 'Find the tab you lost.', text: 'Press Ctrl + L and type part of a title to jump to an open tab.' },
  { key: 'devtools', name: 'Docked DevTools', title: 'Inspect in the same window.', text: 'Press F12 and dock the inspector beside the page you are working on.' },
] as const;
export type ChapterKey = typeof chapters[number]['key'];
export type ChapterShots = Partial<Record<ChapterKey, string>>;
