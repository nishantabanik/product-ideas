# Electron auto-updates

- Release with package version and `v` tag in exact agreement.
- Merge code to main before creating/pushing the release tag.
- Tag workflow builds platform installers and update metadata, creates the corresponding public release if absent, then uploads the assets using `PUBLIC_RELEASE_TOKEN`.
- Manual workflow dispatch on a branch is suitable for build-only matrix validation; publish is skipped unless the ref is a version tag.
- Rollback: publish a higher patch version with the fix; existing installers remain available in prior releases.
- First updater-enabled release is v0.0.1; existing v0.0.0 users need a manual install.
