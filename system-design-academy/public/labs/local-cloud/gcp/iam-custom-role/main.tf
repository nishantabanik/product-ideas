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
  iam_custom_endpoint              = "http://127.0.0.1:4588/"
  iam_beta_custom_endpoint         = "http://127.0.0.1:4588/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_project_iam_custom_role" "lab" {
  role_id     = "sdaObjectMetadataTf"
  title       = "Object metadata reader"
  permissions = ["storage.buckets.get", "storage.objects.get"]
  stage       = "GA"
}
