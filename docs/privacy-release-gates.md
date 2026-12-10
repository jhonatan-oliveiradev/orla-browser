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
