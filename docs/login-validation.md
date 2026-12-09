# Login validation on Windows

Phase 1 is a reliability check for manual sign-in. It does not add a password
vault, autofill, or any import from Vivaldi.

- The native WebView2 smoke test uses a synthetic password and a synthetic
  second step on an ephemeral loopback server. It checks a persistent
  HttpOnly session after a normal app restart and verifies logout.
- This fixture does not validate TLS, provider OAuth, passkeys, real MFA,
  the installer signature, or general resistance to credential theft.
- Do not run the smoke workflow against a user's WebView2 profile. Run it
  in the disposable Windows CI account and never substitute real credentials.
- Same-window HTTP(S) navigation is supported. Windows can route an eligible
  user-initiated new-window request to a separate tab, but it does not
  preserve an OAuth popup's opener relationship. Provider-specific sign-in
  remains unverified. Do not loosen native permissions to make it pass.
- Release review must cover permissions between site views and the local
  shell, session and profile handling, sensitive data in logs or diagnostics,
  and signed installer/update distribution. Review compatibility with a
  reputable external password manager using test accounts before considering
  a vault or credential import.
