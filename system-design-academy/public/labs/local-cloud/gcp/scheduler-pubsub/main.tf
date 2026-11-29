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
  cloud_scheduler_custom_endpoint  = "http://127.0.0.1:4588/v1/"
  pubsub_custom_endpoint           = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_pubsub_topic" "events" {
  name = "sda-schedule-tick"
}

resource "google_pubsub_subscription" "reader" {
  name  = "sda-schedule-tick-reader"
  topic = google_pubsub_topic.events.id
}

resource "google_cloud_scheduler_job" "lab" {
  name      = "sda-publish-tick"
  schedule  = "0 9 * * *"
  time_zone = "UTC"

  pubsub_target {
    topic_name = google_pubsub_topic.events.id
    data       = base64encode("tick")
  }
  depends_on = [google_pubsub_subscription.reader]
}
