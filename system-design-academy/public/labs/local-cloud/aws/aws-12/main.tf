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
    iam = "http://127.0.0.1:4566"
    ssm = "http://127.0.0.1:4566"
    sts = "http://127.0.0.1:4566"
  }
}

resource "aws_ssm_parameter" "lab" {
  for_each = {
    dev  = { port = 8081, description = "Development API" }
    test = { port = 8082, description = "Test API" }
  }
  name        = "/academy/aws/12/${each.key}/api-url"
  type        = "String"
  value       = "http://localhost:${each.value.port}"
  description = each.value.description
}
