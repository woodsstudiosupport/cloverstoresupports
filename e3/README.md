# Clover Store · E3 foundation

A separate rebuild of Clover Store on Woods Studio E3 Core 0.1. The public web deployment is controlled separately through the GitHub deployment setting.

This project includes a new interface, runtime, design system, structured content engine, offline snapshots and Android message-port host. It does not load the previous application screen framework or JavaScript bridge. Existing app/developer/review records are preserved; personal data is migrated without deleting its source.

See [E3 Core](docs/E3-CORE.md) for the component contracts, delivered features and remaining work. This is a foundation preview, not a production 2.0 release or a finished implementation of every proposed feature.

## Run and check

Run `node --test tests/*.test.mjs` from this directory. Serve `index.html` and the `runtime`, `ui` and `content` directories using a normal HTTPS/static development host. There is no Node dependency installation or frontend framework build step.

Android build requirements are Gradle 8.13, JDK 21, SDK platform 36 and Node.js.
From this directory, run `gradle :android:bundleRelease :wear:bundleRelease` to
build both targets, or use `python3 android/build.py` with `--wear` for Wear OS.
The phone and TV target preserves the existing application ID and update path.

## Editing public content

- Existing catalogue records remain in the repository root JSON documents.
- `content/app-metadata.json` adds attributed E3-specific facts keyed by listing ID. The five publisher declarations default to `n/a` for each listed app. The snapshot generator supplies the same defaults for newly listed apps.
- `content/editorial.json` contains editorial collections using existing listing IDs.
- `content/layout.json` selects supported Discover components.
- `content/themes.json` contains validated theme colours and modes.
- `content/trust.json` contains public verification keys only. It is currently unconfigured.

The snapshot generator gathers the root documents into one E3 feed. Signed content delivery additionally requires a configured publishing key and channel. App code and platform capabilities ship through an app release.

## Publisher declarations

Use **Settings → Publisher declarations** in E3 to export a Yes / No / N/A draft alongside a listing submission. For a new listing, add its app ID to `registry.json` before approving its declarations. A repository maintainer reviews the publisher and applies the draft with:

```sh
python3 e3/scripts/approve-declarations.py path/to/declarations.json
```

Review and commit the resulting `e3/content/app-metadata.json` change. The main-branch snapshot workflow republishes the declarations with the catalogue, and clients check the feed every 30 seconds while visible. `n/a` does not count as evidence for a preference filter.

## EdgeOne cutover

Publish `edgeone/index.html` as the existing EdgeOne project's root `index.html` once. This launcher shows the upgrade notice immediately and checks `web/deployment.json` on GitHub before loading any storefront code.

- Keep `{"tag":"under-upgrades"}` while the public storefront is closed.
- After validating and merging the E3 source, use `{"tag":"","storefront":"e3"}` to open E3 from `main`.
- Set a non-empty tag or branch with `"storefront":"e3"` to load another E3 revision. The launcher resolves it to a commit and loads that commit's CSS and ES modules through jsDelivr.
- Restore `{"tag":"under-upgrades"}` to close the public storefront again. Visitors pick up the change on reload.

For local preview, serve the E3 directory and open its top-level `index.html`. The public launcher and local E3 preview use different entry points. The new Android icon is staged from the checked-in `web/assets/store-icon.png` when a build is explicitly requested.

## Clover Store E3.2

Web, phone, TV and Wear OS share the E3.2 surface and accent colours. The phone
and TV build retains storage, APK download management and TV QR handoff.

The Android and Wear OS outputs share application ID
`com.woodsstudio.clover.apps` and belong to one Play listing. Use the mobile track
for the phone and TV bundle and the Wear OS form-factor track for the watch
bundle. The watch manifest requires watch hardware, while the phone and TV
manifest remains compatible with both phones and TVs. Use the same Play app
signing identity for both outputs.

Wear OS keeps a bundled and cached app browser. Each listing shows the app
name, publisher and **Open on Phone** action. Handoff requires the matching
Clover Store update on a connected Android phone. To verify on paired devices,
install both variants signed by the same key, open a listing on the watch and
confirm that the same listing opens in Clover Store. Repeat with the phone
variant removed to verify the watch shows the install-or-update message.

GitHub Actions builds and validates both unsigned bundles.

## Materials 2 delivery

The snapshot workflow publishes Web, Android, TV and Wear OS feeds under
`content/materials2/`. All four are generated from the same registry. Configure
platform headlines, colours and featured counts in `content/materials2/fronts.json`.
The clients validate configuration and retain their last working snapshot or
the bundled catalogue during a failed refresh. Packaged clients use GitHub
data and appearance values with locally installed application code.

The existing EdgeOne launcher continues to use the `e3` storefront routing
key. Once Materials 2 is deployed, set `legacyE3Retired` to true in
`web/deployment.json` to serve a valid empty catalogue with announcements to
older E3 clients while the four Materials 2 feeds continue to list apps.
