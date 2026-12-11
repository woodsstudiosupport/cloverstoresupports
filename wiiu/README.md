# Clover Store Materials 2.0 — M2.WUP
Woods Studio | 0.1.0 developer preview | Aroma WUHB target

Use the existing root catalogue.json schemaVersion 2 and its registry, developers, reviews, releases, announcements and collections endpoints. Refresh every 30 seconds. Filter installable releases by platform wiiu; never treat other platforms as installable. No separate marketplace.

## Native implementation contract
TV and GamePad have independent render targets. Standard: TV marketplace, GamePad details or modal "Choose an app on the TV Screen" with "Use the GamePad instead". Off-TV: complete touch marketplace on GamePad, TV standby. DS Mode: dedicated upper TV artwork/details and lower GamePad touch grid, search, dock and install controls. Preserve selection, queue and navigation across mode changes. Private data stays on GamePad. Persist preferences locally.
Startup: black screens, centered Wii mark, standalone U collides from right, original coin-like chime and 120ms rumble, combined mark shrinks to bottom, Woods Studio logo then Clover Store logo, real initialization progress. Menu bundle uses Store icon and Clover Store title. Bundle branding locally. If no marketplace reachable, TV black with centered Store mark/title and Woods Studio bottom; GamePad "Offline or No Store Available". Retry every 30 seconds. Restore prior display mode on reconnect.
Features: Discover, Browse, Search, Library, Downloads, Settings; stylus, touch keyboard, swipe, optional motion navigation, haptics, screen swap, dual preview, private inspector, storage and download monitor. Settings: DS Mode, remember display, animation, rumble, sound, volume, retry. Default standard mode, sound and rumble enabled, volume 75%.
Security: stage downloads, verify SHA-256, reject traversal/symlinks, restrict writes to approved app/plugin paths, never touch minute, hax, redNAND, firmware or recovery. No unverified install or automatic execution. WUHB/RPX/WPS and vetted ZIP support planned. ELF informational only.
## Status
Portable state model only. Native renderer, network parser, assets, audio, controller integration, installer and WUHB packaging remain to implement and test. No binary or published listing yet.
