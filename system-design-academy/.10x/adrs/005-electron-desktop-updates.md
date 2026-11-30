# ADR-005: Electron desktop updates

**Status:** Accepted
**Date:** 2026-11-30
**Feature:** electron-auto-updates

## Context

The desktop installers are published as GitHub release assets. Users need to learn when newer versions are available. The existing macOS builds are unsigned, while Windows and Linux use NSIS and AppImage.

## Decision

Use electron-updater with a generic provider backed by the public downloads repo's latest release assets for Windows/Linux. On macOS, notify users and open the release page for manual DMG replacement rather than attempting unsigned self-updates. Create missing public releases in the tag workflow and upload generated metadata alongside installers.

## Alternatives considered

| Alternative | Pros | Cons | Why not |
|---|---|---|---|
| In-app updater on all platforms | Consistent install UX | macOS requires signed/notarized app for reliable auto-update | Signing is not available |
| Manual release-page updates on all platforms | Simple and works with current assets | Windows/Linux users reinstall manually | Does not meet requested restart/install UX |

## Consequences

### Positive
- Windows/Linux users can download and install updates in-app.
- macOS users receive version notices without unsupported unsigned update attempts.

### Negative
- First updater-enabled release must be installed manually by existing v0.0.0 users.
- macOS users install each update manually until builds are signed/notarized.

### Risks
- Public release assets or GitHub availability may be temporarily unavailable; update checks must fail open and leave the app usable.

## Dependencies

- Public release repository remains accessible to users.
- Each release uses a monotonically increasing package version and matching `v` tag.
