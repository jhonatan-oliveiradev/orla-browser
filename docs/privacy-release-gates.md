# Orla Windows: privacy release gates

Keep real passwords and sensitive accounts out of the experimental preview.
These criteria support a release decision; they are not a security certification.

| Gate | Required evidence |
| --- | --- |
| Private browsing | Confirm InPrivate in WebView2 before private navigation, including on reused views. Verify same-origin cookie separation in both directions and ensure private addresses stay out of Orla's persisted data. Before release, also verify close/reopen, disk traces, and permissions on a clean Windows profile. |
| Site/app boundary | Review the Tauri shell, regular site WebViews, popups, and private WebView separately. Verify that site pages cannot invoke privileged shell commands, inherit extension access in private mode, or write private addresses into normal history, telemetry or diagnostics. |
| Sign-in | Check session restart and logout with synthetic fixtures. Then validate TLS, popup/OAuth, MFA/passkeys and an external password manager with disposable accounts. A green localhost test does not establish provider compatibility or justify real credentials. |
| Distribution | Verify the publisher signature of the exact installer, test install and upgrade/rollback on clean Windows, and publish through an official channel. A checksum alone is not a signature. |

Private windows do not hide browsing from visited sites, network operators or
a compromised device. Files saved by the user can remain after the window
closes. This preview does not import passwords or include an Orla password vault.


## Test the exact Windows installer (local QA)

Use a clean Windows VM with an interactive desktop and no real accounts.
Check Authenticode for both the installer and the installed executable before
approving a signed candidate. The expected publisher subject must be checked
against a trusted release record, not copied from the candidate signature.

```powershell
./scripts/check-windows-signature.ps1 -Path 'C:\QA\Orla-setup.exe' -RequireSigned -ExpectedPublisher '<approved certificate subject>'
./scripts/check-windows-signature.ps1 -Path 'C:\QA\Orla\orla-browser.exe' -RequireSigned -ExpectedPublisher '<approved certificate subject>'
node scripts/smoke-installed-windows.mjs 'C:\QA\Orla\orla-browser.exe'
```

The installed-executable test uses Windows UI Automation and a temporary
loopback fixture, not the debug smoke hook. It checks synthetic sign-in,
a second step, private session separation and logout. It does not establish
real identity provider or passkey compatibility. Record the exact installer
SHA-256, Authenticode status, publisher and test output together. A build
without a verified signature remains a preview, even if these tests pass.

## Windows signing tracks

- **Controlled pilot:** prepare an MSIX and certify it with the first Store submission set to [Private audience](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/visibility-options). Only approved tester accounts should be admitted. Store signing happens after certification; it does not sign the standalone installer. No public visibility, automatic conversion, or Store submission without the owner's approval.
- **Direct Windows installer:** connect a trusted code-signing provider under the approved publisher identity, sign both the bundled executable and the final installer with a timestamp, and verify the installed executable and uninstaller where applicable. Keep signer credentials outside pull-request jobs. Verify the exact signed artifacts on a clean Windows client with Smart App Control enabled before sharing them.
- **Browser security stays separate:** verify private data boundaries, site-to-app isolation, signed updates and the real sign-in/credential-manager flows with disposable accounts. Store signing and successful synthetic tests are not substitutes for security review.

### MSIX packaging verification
The Windows validation workflow packs and unpacks an **unsigned** MSIX with a
synthetic identity and checks the exact executable hash. It neither installs nor
uploads the MSIX. For a Store candidate, run `scripts/package-windows-msix.ps1`
with the reserved Partner Center product's exact Identity Name, Publisher and
Publisher Display Name, plus an increasing four-part version ending in `0`.
Never submit the synthetic package or use another application's identity.
The Store path does not use the NSIS bootstrapper; validate WebView2 availability,
launch, signed updates and profile behavior on clean supported Windows clients.
