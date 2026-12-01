# Electron auto-updates

- Passed: production web build.
- Passed: all 326 Vitest tests, including 2 new version comparison tests.
- Passed: Node syntax checks for Electron main/update modules.
- Passed: macOS arm64 DMG packaging.
- Pending: Windows and Linux installer build/update smoke tests in GitHub Actions.
- Manual release test still needed after merge: publish v0.0.1, install it, publish a later test version, then verify prompts and install paths per OS.
