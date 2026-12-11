# Daily-driver parity: private Windows pilot

The pilot is a migration test, not a declaration of Chromium feature parity. If a task makes a tester return to Vivaldi, record the task, expected behaviour, whether it blocks migration, and the version tested. Use fictional accounts and fixtures. Certification and a green CI check do not equal validation with real credentials.

| Priority | Complete a real task in the pilot | Pass before claiming parity |
| --- | --- | --- |
| P0 | Sign in, including a login that uses a new window, then sign out | Account remains usable on a regular tab; the private session neither inherits nor leaves the regular login; sign-out is observable |
| P0 | Bring bookmarks from Vivaldi and resume yesterday's work | Import nested HTML folders without changing the source. Restore selected workspace and tabs after a normal close, then repeat after an interrupted session |
| P0 | Use a password manager | Disposable vault only: unlock, offer/fill on the intended origin with approval, log out and verify private-window exclusion. Real Bitwarden compatibility remains an open gate |
| P1 | Download a file and retrieve it again | Save, cancel, and open the folder; history states remain correct after restart |
| P1 | Debug a local web project | Open F12 quick inspector; select **DevTools completo** for the active HTTP(S) tab. Follow a breakpoint in Sources, capture a Performance recording, and inspect the test site's cookies/storage in Application. The automated check only exercises the launch; the panels still need a Windows hands-on check |
| P1 | Install and update the private Windows pilot | Install from the Store with protections enabled on a clean Windows machine; update without uninstalling and confirm the old profile is preserved |

## Differentiators after the daily-driver gates

- **React DevTools:** spike the official Components and Profiler on local or explicitly enabled development pages. Keep it opt-in and out of private sessions. Do not ship a global page hook or claim Chrome Web Store compatibility.
- **PING in the sidebar:** prototype an optional pinned panel with its own sign-in and a way to open the conversation in a normal tab. Keep it off by default, isolated from browser history and credentials. Do not add calls, proactive notifications, or screen sharing before validating that sidebar chat itself is useful.
