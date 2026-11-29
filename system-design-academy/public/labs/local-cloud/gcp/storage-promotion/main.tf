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
  storage_custom_endpoint          = "http://127.0.0.1:4588/storage/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_storage_bucket" "staging" {
  name          = "sda-promotion-staging"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket" "release" {
  name          = "sda-promotion-release"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket_object" "staged" {
  bucket  = google_storage_bucket.staging.name
  name    = "release.txt"
  content = "release candidate"
}

data "google_storage_bucket_object_content" "staged" {
  bucket = google_storage_bucket.staging.name
  name   = google_storage_bucket_object.staged.name
}

resource "google_storage_bucket_object" "promoted" {
  bucket  = google_storage_bucket.release.name
  name    = "release.txt"
  content = data.google_storage_bucket_object_content.staged.content
}
