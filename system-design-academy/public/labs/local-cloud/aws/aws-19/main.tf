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
    apigateway = "http://127.0.0.1:4566"
    iam        = "http://127.0.0.1:4566"
    sts        = "http://127.0.0.1:4566"
  }
}

resource "aws_api_gateway_rest_api" "lab" {
  name        = "sda-aws-19-orders"
  description = "Orders control-plane lab"
}
