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
  name                    = "sda-policy-net"
  auto_create_subnetworks = false
}

resource "google_compute_firewall" "ingress" {
  name          = "sda-policy-in"
  network       = google_compute_network.lab.id
  direction     = "INGRESS"
  source_ranges = ["10.23.0.0/24"]
  priority      = 900
  allow {
    protocol = "tcp"
    ports    = ["443"]
  }
}

resource "google_compute_firewall" "egress" {
  name               = "sda-policy-out"
  network            = google_compute_network.lab.id
  direction          = "EGRESS"
  destination_ranges = ["10.24.0.0/24"]
  priority           = 800
  allow {
    protocol = "udp"
    ports    = ["53"]
  }
}
