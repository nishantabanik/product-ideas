# Electron auto-updates

- macOS reads only the public GitHub latest-release API; version tags must be numeric `vMAJOR.MINOR.PATCH`.
- macOS opens a fixed public releases URL rather than trusting an API-provided URL.
- Windows/Linux updater trusts release artifacts served over HTTPS from the public GitHub repository. Protect write access to that repository and its release workflow token.
- No update check blocks app startup; failures are logged.
- No credentials are embedded in app code or update URLs.
