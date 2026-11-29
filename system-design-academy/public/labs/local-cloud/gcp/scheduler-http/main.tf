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
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_cloud_scheduler_job" "lab" {
  name      = "sda-health-check"
  schedule  = "0 9 * * *"
  time_zone = "UTC"

  http_target {
    http_method = "GET"
    uri         = "http://127.0.0.1:4588/_floci-gcp/health"
  }
}
