# Electron auto-updates

- Update checks are best-effort; network/API failure leaves the app usable and emits a console warning.
- Operational check after release: verify public release contains Windows EXE, Linux AppImage, both macOS DMGs, and latest platform metadata files.
- User reports of failed updates should capture OS, installed version, target version, and updater error without collecting tokens or cloud credentials.
- No telemetry or automated health reporting is added.
