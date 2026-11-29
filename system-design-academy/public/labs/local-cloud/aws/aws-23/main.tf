terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "5.100.0"
    }
  }
}

provider "aws" {
  region                      = "us-east-1"
  access_key                  = "test"
  secret_key                  = "test"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_region_validation      = true
  skip_requesting_account_id  = true

  endpoints {
    appconfig = "http://127.0.0.1:4566"
    iam       = "http://127.0.0.1:4566"
    sts       = "http://127.0.0.1:4566"
  }
}

resource "aws_appconfig_application" "lab" {
  name = "sda-aws-23-checkout"
}

resource "aws_appconfig_configuration_profile" "lab" {
  application_id = aws_appconfig_application.lab.id
  name           = "checkout-settings"
  location_uri   = "hosted"
  type           = "AWS.Freeform"
}

resource "aws_appconfig_hosted_configuration_version" "lab" {
  application_id           = aws_appconfig_application.lab.id
  configuration_profile_id = aws_appconfig_configuration_profile.lab.configuration_profile_id
  content_type             = "application/json"
  content                  = jsonencode({ checkoutEnabled = false })
}
