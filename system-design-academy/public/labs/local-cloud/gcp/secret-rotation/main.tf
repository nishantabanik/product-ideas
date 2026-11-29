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
  secret_manager_custom_endpoint   = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_secret_manager_secret" "lab" {
  secret_id = "sda-app-rotation"
  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "initial" {
  secret      = google_secret_manager_secret.lab.id
  secret_data = "initial-demo"
}

resource "google_secret_manager_secret_version" "rotated" {
  secret      = google_secret_manager_secret.lab.id
  secret_data = "rotated-demo"
  depends_on  = [google_secret_manager_secret_version.initial]
}
