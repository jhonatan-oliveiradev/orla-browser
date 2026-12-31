# Consolidated Windows preview

This branch combines the Windows preview stack (#19–#28) with the
earlier workspace, reading, private-window and research work (#13–#14).
The current Next.js website, including its cinematic archive, stays as it
was on main. The older landing from #18 is preserved separately as
[`archive/editorial-motion-v2`](https://github.com/jhonatan-oliveiradev/orla-browser/tree/archive/editorial-motion-v2).
It is not mounted or deployed.

Deliberate decisions in the integration:

- One bookmark store for both the migration preview and the bookmark
  manager. Persist paths and standalone folders together; keep HTML
  import, local Vivaldi Bookmarks import, and HTML export.
- Keep the newer split-view focus checks and persistence while passing
  the workspace's profile to every native tab creation path. Moving a
  tab across profiles recreates its webview.
- Keep screenshot/eyedropper controls separate from saving a research
  reference. Ctrl+Shift+Y saves the selected text as a reference; it
  does not take a screenshot.
- Keep the current preview workflow scoped to pull requests targeting
  main and manual runs. The installer artifact and SHA-256 manifest wait
  for both the installer launch check and native WebView2 exercises.

## Before distributing outside the team

1. Require the Windows validation workflow (installer, native WebView2
   scenarios, and checksum) to pass on the exact candidate commit. Smoke
   scenarios use synthetic data only.
2. On a clean Windows device, check install, launch, update/rollback,
   uninstall, publisher trust and SmartScreen behavior. Test profiles,
   favorites, split focus, downloads and sign-in compatibility with test
   accounts, not personal credentials.
3. Distribute a signed installer with release notes and a checksum via
   an official, versioned download location. A checksum is an integrity
   check, not a publisher signature. Start with a small preview cohort.
4. This change does not add password import or an internal credential
   vault. Do not advertise either, or treat the fixture as a security audit.
