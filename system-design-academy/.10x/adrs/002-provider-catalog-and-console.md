# ADR-002: Provider catalogs and a separate Floci console

**Status:** Accepted

Each provider catalog puts shared runtime setup in a collapsed disclosure and lists numbered exercises underneath. Lab steps expand on demand. A small, explicitly labeled link opens the stock Floci console in a separate tab. The Academy retains its place and does not embed or contact the local runtime.

Use a standalone console bound to loopback, connected to the emulators over a private container network. This avoids exposing the container socket for automatic console startup. An embedded console was rejected because it competes with instructions for space; a sized popup was rejected because browsers can block it or ignore sizing.

Target 30 distinct labs per provider. Release requires each published lab to pass GUI execution and Terraform plan/apply/cleanup on pinned versions. Exercises remain drafts until both paths pass. Publish only the Academy instructions and assets; practice stays local.
