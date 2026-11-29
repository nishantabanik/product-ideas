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
  name = "sda-fanout"
}

resource "google_pubsub_subscription" "invoice" {
  name  = "sda-fanout-invoice"
  topic = google_pubsub_topic.events.id
}

resource "google_pubsub_subscription" "audit" {
  name  = "sda-fanout-audit"
  topic = google_pubsub_topic.events.id
}
