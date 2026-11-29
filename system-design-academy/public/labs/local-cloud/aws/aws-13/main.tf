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
    iam            = "http://127.0.0.1:4566"
    secretsmanager = "http://127.0.0.1:4566"
    sts            = "http://127.0.0.1:4566"
  }
}

resource "aws_secretsmanager_secret" "lab" {
  name                    = "academy/aws/13/token"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "lab" {
  secret_id     = aws_secretsmanager_secret.lab.id
  secret_string = "academy-demo-token-only"
}
