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
  name          = "sda-asset-cache"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket_object" "manifest" {
  bucket        = google_storage_bucket.lab.name
  name          = "manifest.json"
  content       = "{\"script\":\"bundle-v1.js\"}"
  cache_control = "no-cache"
  content_type  = "application/json"
}

resource "google_storage_bucket_object" "bundle" {
  bucket        = google_storage_bucket.lab.name
  name          = "bundle-v1.js"
  content       = "console.log(\"release 1\");"
  cache_control = "public, max-age=31536000, immutable"
  content_type  = "application/javascript"
}
