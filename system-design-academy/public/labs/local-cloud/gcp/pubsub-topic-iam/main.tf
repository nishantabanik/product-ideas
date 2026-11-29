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
  iam_custom_endpoint              = "http://127.0.0.1:4588/"
  iam_beta_custom_endpoint         = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_pubsub_topic" "events" {
  name = "sda-topic-iam"
}

resource "google_service_account" "workload" {
  account_id   = "sda-topic-writer"
  display_name = "Topic writer"
}

resource "google_pubsub_topic_iam_member" "publisher" {
  topic  = google_pubsub_topic.events.name
  role   = "roles/pubsub.publisher"
  member = "serviceAccount:${google_service_account.workload.email}"
}

resource "google_pubsub_topic_iam_member" "viewer" {
  topic  = google_pubsub_topic.events.name
  role   = "roles/pubsub.viewer"
  member = "user:lab-viewer@example.com"
}
