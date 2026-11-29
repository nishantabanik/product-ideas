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
  monitoring_custom_endpoint       = "http://127.0.0.1:4588/v3/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_monitoring_metric_descriptor" "lab" {
  type         = "custom.googleapis.com/sda/queue_depth"
  display_name = "Queue depth"
  description  = "Number of items waiting right now."
  metric_kind  = "GAUGE"
  value_type   = "INT64"
  unit         = "1"
}
