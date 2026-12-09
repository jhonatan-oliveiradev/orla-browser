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
- On Windows, a user-initiated request can open a native popup in the
  same WebView2 environment. The window title shows the origin, and the site
  has no Orla command bridge. Only one popup per opener and four total are
  allowed; automatic and nested requests are blocked. The popup cannot request
  additional permissions or start downloads. The smoke test checks child-to-opener
  messaging and suppression of a timer-opened window. Provider-specific sign-in
  remains unverified.
- Release review must cover permissions between site views and the local
  shell, session and profile handling, sensitive data in logs or diagnostics,
  and signed installer/update distribution. Review compatibility with a
  reputable external password manager using test accounts before considering
  a vault or credential import.
