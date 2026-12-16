# Changelog

## 2.0.16

- Open a board fullscreen on a chosen Windows display using the same startup settings as Mac. Existing selections carry over. The option defaults to off and also applies when ChurchBoard starts at Windows sign-in.
- Request a minimized window when starting the embedded ProdMesh audio engine automatically on Windows.

## 2.0.15

- Fix a blank Mac startup window by waiting for the dashboard to load before entering fullscreen. Show loading status and retry failed or stalled requests automatically.

## 2.0.14

- Replace the outdated personal access token instructions in the Planning Center Services module dialog with the shared OAuth setup steps. Fix **Read setup instructions** to open the current guide.

## 2.0.13

- Make shared Planning Center OAuth the default. Use **Connect Planning Center** to authorize Services with the ChurchBoard app in your organization.
- Move custom registrations into **Use your own OAuth (developer only)**, the third connection option. Existing personal access token connections are supported during the migration to OAuth.
- Add OAuth reconnect and disconnect, automatic token refresh, and a hosted callback for shared sign-in. Update the Planning Center setup and migration instructions.

## 2.0.12

- Recalculate the active Planning Center service for multi-service plans. Ignore stale LIVE timestamps during the selected service and place leading pre-service and countdown items before the scheduled start.
- Increase the contrast and size of Audio/Visual and Person notes in the Order of Service and let them wrap.
- Add an optional Mac startup display that opens a selected board fullscreen on a chosen monitor. It defaults to off.
- Connect multiple mixers and assign each Audio Board fader and personal in-ear bus to its console. X32/M32 and WING support personal sends.
- Map shared in-ear sources to each console’s input using channel names when available. In Producer, **Use saved settings** recalls the person’s saved levels and mute states on their current mix, including after a position or console change.

## 2.0.11

- ProPresenter polling limits concurrent presentation requests and tolerates optional endpoint failures. The playlist widget displays the live presentation and its slides when playing directly from the Library.
- Planning Center Services LIVE navigation skips section headers when counting steps, preventing the target from being overshot (#43). Matching prefers normalized titles, accepts close matches, and can infer a single item between two matched playlist neighbors.
- Added read-only monitoring for Sennheiser EM 300–500 G4 receivers on firmware 1.7.0 and newer (#42). EM 100 G4 is outside the documented Ethernet protocol.
- Added fader and mute support for Allen & Heath Avantis, dLive and SQ, and read-only Yamaha CL/QL/TF support. See [Audio consoles](docs/CONSOLE_INTEGRATIONS.md) for model-specific capabilities. Physical verification of the new hardware integrations is pending.
- Both microphone card styles show battery percentage and a tall, thin trace of recent receiver audio levels by default. Demonstration mode provides animated examples and can be toggled without losing its sample microphones.
- Core Settings accepts PNG, JPEG and WebP uploads up to 1 MB as the default icon for unassigned photo cards. Widgets that select a Planning Center media item continue to prefer it.
- Order of Service can display the Planning Center Description beneath each item title. Deleting the Audio Board's SPL meter now persists across reloads.
- Bundled builds retain the certificate policy file required by the Python runtime when present, fixing HTTPS startup for the local beta.

Console protocol code is adapted from [ProDeck](https://github.com/whiteoakmedia/prodeck) by Zach Green and White Oak Media under the MIT License. [Slide-Desk](https://github.com/gavinpep98/Slide-Desk) informed behavior and [Micboard](https://micboard.io/) by Karl Swanson inspired the mic display. See [third-party notices](THIRD_PARTY_NOTICES.md) and the [ProDeck license](licenses/PRODECK.txt).
