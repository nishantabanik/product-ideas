terraform {
  required_version = "~> 1.10.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "= 3.117.1"
    }
  }
}

provider "azurerm" {
  environment                = "stack"
  metadata_host              = "azure:4577"
  subscription_id            = "00000000-0000-0000-0000-000000000001"
  tenant_id                  = "00000000-0000-0000-0000-000000000002"
  client_id                  = "11111111-1111-1111-1111-111111111111"
  client_secret              = "floci-az-dev-secret"
  skip_provider_registration = true
  use_cli                    = false
  use_msi                    = false
  use_oidc                   = false

  features {}
}

locals {
  location = "eastus"
}
