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
  name                    = "sda-vm-net"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "lab" {
  name          = "sda-vm-sub"
  ip_cidr_range = "10.25.0.0/24"
  region        = "us-central1"
  network       = google_compute_network.lab.id
}

resource "google_compute_instance" "lab" {
  name         = "sda-mock-vm"
  machine_type = "e2-standard-2"
  zone         = "us-central1-a"

  boot_disk {
    initialize_params {
      size = 10
      type = "pd-standard"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.lab.id
  }
}
