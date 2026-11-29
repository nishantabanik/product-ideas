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
  s3_use_path_style           = true

  endpoints {
    iam = "http://127.0.0.1:4566"
    s3  = "http://127.0.0.1:4566"
    sts = "http://127.0.0.1:4566"
  }
}

resource "aws_s3_bucket" "lab" {
  bucket        = "sda-aws-02"
  force_destroy = true
}

resource "aws_s3_object" "status" {
  for_each = { reports = "current", archive = "archived" }
  bucket   = aws_s3_bucket.lab.id
  key      = "${each.key}/status.txt"
  content  = each.value
}
