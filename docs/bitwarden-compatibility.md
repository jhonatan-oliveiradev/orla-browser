# Bitwarden extension compatibility gate (Windows)

Status: **unverified**. Passing the Windows fixture does not validate a real Bitwarden vault or allow migrating real passwords.

## What the current Orla supports

- Installs a reviewed, unpacked extension folder into the ordinary site profile. It does not implement Edge/Chrome store installation, extension toolbar actions or extension pop-up UI. Extensions are disabled in separated and private profiles; do not change this to make a test pass.
- Microsoft [documents AddBrowserExtension for an unpacked folder](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2profile7). The [extension object](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2browserextension) manages extension lifecycle, not the toolbar.
- Bitwarden's [browser extension onboarding](https://bitwarden.com/help/getting-started-browserext/) uses the extension UI. Its [autofill documentation](https://bitwarden.com/help/auto-fill-browser/) requires an authenticated, unlocked extension, and some paths rely on browser actions or shortcuts. Loading a manifest or running a content script is not enough.

## Automated prerequisite

The Windows smoke install uses a synthetic MV3 content script and service worker on a loopback fixture. It confirms content-to-worker messaging in the ordinary profile and verifies no extension injection in the separated or private profile. It never downloads Bitwarden, opens a remote site or uses a credential vault. The native smoke uses a fresh hosted Windows runner, separate from the runner that installs the normal executable. It runs before the installed UI test, so an installed login regression cannot prevent a result for the extension/profile prerequisite. Neither runner reuses a user profile, and checksum and artifact upload require both jobs' checks to pass.

## Next validation on a clean Windows VM

1. In a disposable Windows user or VM, record exact Orla commit, WebView2 runtime, and Bitwarden version and provenance. Use a reviewed, official distribution or a build pinned to Bitwarden's official source. Do not use packages from extension mirrors or a personal browser profile.
2. Install the package through the existing manifest review. Observe whether the real extension can open its own normal-profile login/unlock surface. If unavailable, record this as a blocker; do not allow arbitrary extension URLs in the ordinary navigation field or add a privileged page bridge.
3. Once an extension-owned surface is viable, use a test-only vault and a controlled HTTPS login site with fictitious entries. Validate unlock, an explicit fill for the expected origin, no fill on a different origin, update, lock/logout and restart. Confirm the extension stays unavailable in isolated and private windows. Never log values or use real credentials, and do not reuse an existing account for QA.
4. Only after these pass, name which flows work and which do not. Review native messaging, keyboard commands and pop-ups separately; successful autofill does not prove those work.
