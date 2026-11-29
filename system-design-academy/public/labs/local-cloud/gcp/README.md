# Local Google Cloud labs

Use the Google Cloud setup on the Academy Local Cloud Labs page. The pinned Floci GCP emulator listens on `127.0.0.1:4588` and uses the project `floci-local`.

Download one lab’s `main.tf` into an empty directory. Run the commands from that lab’s Terraform card. `terraform init` downloads the pinned Google provider 7.36.0. The provider uses a fake OAuth token and explicit loopback endpoints. Use the card’s guarded commands for plan, apply and destroy; they fail closed if a Terraform HTTP request tries to leave loopback.

Use the card’s **Verify** commands (`curl` and `jq`) to check the expected outcome. Destroy the resources before stopping the stack. If you did the console exercise, remove its resources before applying Terraform to avoid name collisions.

The original Pub/Sub pilot is in `terraform/main.tf`. Floci UI 0.8.0 handles topic creation, inspection and deletion. Subscription creation and message delivery use Terraform and the local REST API. The catalog is source-checked and awaits end-to-end GUI and Terraform testing.
