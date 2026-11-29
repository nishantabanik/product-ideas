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
  cloud_run_custom_endpoint        = "http://127.0.0.1:4588/v2/"
  cloud_run_v2_custom_endpoint     = "http://127.0.0.1:4588/v2/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_cloud_run_v2_service" "lab" {
  name                = "sda-web-revision"
  location            = "us-central1"
  deletion_protection = false

  template {
    containers {
      image = "nginx:latest"
      ports {
        container_port = 80
      }
    }
  }
}
