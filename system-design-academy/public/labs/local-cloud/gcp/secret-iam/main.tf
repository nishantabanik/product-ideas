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
  iam_custom_endpoint              = "http://127.0.0.1:4588/"
  iam_beta_custom_endpoint         = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_secret_manager_secret" "lab" {
  secret_id = "sda-scoped-secret"
  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "ungranted" {
  secret_id = "sda-ungranted-secret"
  replication {
    auto {}
  }
}

resource "google_service_account" "workload" {
  account_id   = "sda-secret-reader"
  display_name = "Scoped secret reader"
}

resource "google_secret_manager_secret_iam_member" "reader" {
  secret_id = google_secret_manager_secret.lab.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.workload.email}"
}
