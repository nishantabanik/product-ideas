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
  eventarc_custom_endpoint         = "http://127.0.0.1:4588/v1/"
  pubsub_custom_endpoint           = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_pubsub_topic" "events" {
  name = "sda-route-source"
}

resource "google_eventarc_trigger" "lab" {
  name     = "sda-route-trigger"
  location = "us-central1"

  matching_criteria {
    attribute = "type"
    value     = "google.cloud.pubsub.topic.v1.messagePublished"
  }
  matching_criteria {
    attribute = "topic"
    value     = google_pubsub_topic.events.name
  }
  destination {
    http_endpoint {
      uri = "http://127.0.0.1:4588/_floci-gcp/health"
    }
  }
  transport {
    pubsub {
      topic = google_pubsub_topic.events.id
    }
  }
}
