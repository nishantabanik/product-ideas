# Electron desktop update notifications

## Goal

Notify installed desktop-app users when a newer public release is available. Windows and Linux should download updates and offer restart/install. Unsigned macOS builds should show an update notice and open the public release page for manual DMG installation.

## Design

- Use `electron-updater` for Windows NSIS and Linux AppImage downloads/install.
- Publish updater metadata and all generated platform artifacts to the public downloads repository from the existing tag workflow.
- Create the public GitHub release automatically when a version tag does not already have one.
- Check for a newer release on app startup; updater/network failures must not prevent app startup.
- On macOS, use the public GitHub release API for version detection and open the release page; do not attempt unsupported unsigned in-place updates.
- Bump the desktop app package version for this first updater-enabled release. Existing v0.0.0 installations cannot display an update notice because they do not contain updater code; users must install the first updater-enabled version manually.

## Acceptance

- The workflow produces and publishes update metadata with installers for a new version tag.
- Windows/Linux packaged apps detect releases, download updates, and offer restart/install.
- macOS packaged apps detect releases and offer a manual release-page download.
- No update-check failure blocks normal app launch.
- Validate app build/tests and workflow structure; CI-built installers provide the platform packaging check.
