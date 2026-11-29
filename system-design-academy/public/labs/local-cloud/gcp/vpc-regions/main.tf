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
  compute_custom_endpoint          = "http://127.0.0.1:4588/compute/v1/"
  resource_manager_custom_endpoint = "http://127.0.0.1:4588/v1/"
  service_usage_custom_endpoint    = "http://127.0.0.1:4588/v1/"
  cloud_billing_custom_endpoint    = "http://127.0.0.1:4588/v1/"
}

resource "google_compute_network" "lab" {
  name                    = "sda-regional-net"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "central" {
  name          = "sda-regional-central"
  ip_cidr_range = "10.22.0.0/24"
  region        = "us-central1"
  network       = google_compute_network.lab.id
}

resource "google_compute_subnetwork" "east" {
  name          = "sda-regional-east"
  ip_cidr_range = "10.22.1.0/24"
  region        = "us-east1"
  network       = google_compute_network.lab.id
}
