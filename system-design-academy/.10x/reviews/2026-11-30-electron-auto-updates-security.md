# Electron auto-updates security review

- macOS API response is not trusted for navigation; only strict semantic version tags are accepted and navigation uses a fixed GitHub releases URL.
- Windows/Linux update metadata and installers are retrieved from the public GitHub release over HTTPS.
- No token or credential is bundled in the application.
- Release signing is not configured. Protect public repo write access and the `PUBLIC_RELEASE_TOKEN` Actions secret.
- Scope reviewed; no blocking issue found. Cross-platform updater package verification remains pending CI.
