# Clover Store Forma preview — E3.UI64 Build 1276471 compatibility

Branch `forma/windows-preview` builds an optional Forma Account sign-in panel.
This is not Store 4.0 and does not enable the public account-required gate.
Forma must enable its closed Store preview and complete migration 0010 first.
The native app opens the system browser, uses the reserved loopback callback,
validates state, PKCE, signed identity and UserInfo, and retains rotating refresh
credentials encrypted to the current Windows user (DPAPI). No login UI or secret
is embedded in the Store's WebView. Account status requires server verification.
If an account cannot be verified, the preview stays usable without an account.

On a private browser, users with an enrolled authenticator may opt into 180-day
trust after entering a current authenticator code. Trust does not replace password
verification, live account session validation, or revocation. Sign out locally
and revoke Store under Forma's Linked services if remote sign-out fails. Browser
trust is independently removable in Forma → Security & devices.

This workflow produces a private test artifact only, not a public update/release.
After live testing, integrate into Materials 2+ and the Store 4.0/4.1 roadmap,
and switch mandatory sign-in on only after the public Forma launch.
