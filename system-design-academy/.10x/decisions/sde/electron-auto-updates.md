# Electron auto-updates

- Added electron-updater for Windows NSIS/Linux AppImage and startup update dialogs.
- Added version-aware macOS notice with a fixed public releases link for unsigned DMGs.
- Bumped app and lockfile version to `0.0.1`; configured generic public latest-release feed.
- Updated tag workflow to enforce matching app/tag versions, include updater metadata, and create missing public releases.
- Added version comparison tests and release instructions.
- `npm run build`: passed. `npm test`: 326 passed. Update comparison tests: 2 passed.
- macOS arm64 DMG packaging passed locally; cross-platform packaged installers and live updater behavior remain pending CI/release verification.
