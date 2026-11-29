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
  big_query_custom_endpoint        = "http://127.0.0.1:4588/bigquery/v2/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_bigquery_dataset" "lab" {
  dataset_id = "sda_event_layout"
  location   = "US"
}

resource "google_bigquery_table" "lab" {
  dataset_id          = google_bigquery_dataset.lab.dataset_id
  table_id            = "events"
  deletion_protection = false
  schema = jsonencode([
    { name = "occurred_at", type = "TIMESTAMP", mode = "REQUIRED" },
    { name = "tenant", type = "STRING", mode = "NULLABLE" },
    { name = "kind", type = "STRING", mode = "NULLABLE" },
  ])
  require_partition_filter = true
  clustering               = ["tenant"]
  time_partitioning {
    type  = "DAY"
    field = "occurred_at"
  }
}
