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

resource "google_storage_bucket" "lab" {
  name          = "sda-object-prefixes"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket_object" "tenant_a" {
  bucket  = google_storage_bucket.lab.name
  name    = "tenant-a/report.txt"
  content = "tenant A report"
}

resource "google_storage_bucket_object" "tenant_b" {
  bucket  = google_storage_bucket.lab.name
  name    = "tenant-b/report.txt"
  content = "tenant B report"
}
