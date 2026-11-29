# Local Floci lab. Use the Academy's loopback-only Terraform commands.
terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "7.36.0"
    }
  }
}

provider "google" {
  project                          = "floci-local"
  region                           = "us-central1"
  access_token                     = "floci-local-test"
  user_project_override            = false
  pubsub_custom_endpoint           = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_pubsub_topic" "events" {
  name = "local-topic"
}

resource "google_pubsub_subscription" "receiver" {
  name  = "local-subscription"
  topic = google_pubsub_topic.events.id
}

resource "terraform_data" "message_round_trip" {
  input = {
    topic        = google_pubsub_topic.events.id
    subscription = google_pubsub_subscription.receiver.id
    message      = "hello"
  }

  provisioner "local-exec" {
    command = <<-EOT
      set -eu
      curl -fsS --noproxy '*' -H 'Content-Type: application/json' -d '{"messages":[{"data":"aGVsbG8="}]}' 'http://127.0.0.1:4588/v1/projects/floci-local/topics/local-topic:publish' >/dev/null
      received=$(curl -fsS --noproxy '*' -H 'Content-Type: application/json' -d '{"maxMessages":1,"returnImmediately":true}' 'http://127.0.0.1:4588/v1/projects/floci-local/subscriptions/local-subscription:pull')
      printf '%s\n' "$received" | jq -e '.receivedMessages[0].message.data == "aGVsbG8="' >/dev/null
      printf '%s\n' "$received" | jq -ce '{ackIds: [.receivedMessages[].ackId]}' | curl -fsS --noproxy '*' -H 'Content-Type: application/json' --data-binary @- 'http://127.0.0.1:4588/v1/projects/floci-local/subscriptions/local-subscription:acknowledge' >/dev/null
    EOT
  }
}
