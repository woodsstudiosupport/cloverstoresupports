# Clover Store Forma release candidate — E3.UI64 / Materials web

This branch requires a verified Forma Account, no Connect ID or Discord linking.
Windows E3 2.1 Build 1276471 now opens native sign-in before starting the
storefront. Refresh credentials are protected with Windows DPAPI; identity is
verified with PKCE, issuer, signature, nonce and UserInfo. The native bridge
refuses Store actions without valid access. Failure, revocation or sign-out locks
the view and cancels active download transfers. Already-started external
installers and local installed apps are unaffected.

Materials web uses the exact production URL
https://appstore-woodsstudio.edgeone.dev/ and a separate registered OAuth client.
It verifies the signed identity and UserInfo, saves rotating credentials in the
current tab's sessionStorage, renews while open, and locks on failure/sign-out.
The Wii U promotion, startup sound and vibration are removed. The Android
runtime remains unchanged for appassets.androidplatform.net. Device-local
library/download data is not transferred to Forma or made account-specific.

The 180-day optional private-browser trust policy is scoped to Store and can be
revoked earlier. It does not bypass passwords, consent or live session
validation. The catalogue and external download URLs are public source/assets:
the supported Store client is account-gated, not an access-control boundary
for those public files or already installed old versions.

Deploy Forma 0.9 with migration 0012 and approved public-registration settings
first. Verify public signup, email verification, sign-in, refresh and revoke on
real test accounts. This is a release-candidate branch with CI artifacts; do not
promote until the public Forma service is ready. After approval publish the
Windows update and redeploy the updated root index.html to the exact EdgeOne
site. The root loader imports the storefront from the configured GitHub ref;
promote the branch to main before deploying that loader. Do not regenerate or
replace existing user credentials. Android is unchanged.
