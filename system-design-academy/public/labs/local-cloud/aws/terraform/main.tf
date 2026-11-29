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
  s3_use_path_style           = true
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_region_validation      = true
  skip_requesting_account_id  = true

  endpoints {
    s3 = "http://localhost:4566"
  }
}

resource "aws_s3_bucket" "lab" {
  bucket = "local-s3-lab"
}

resource "aws_s3_object" "hello" {
  bucket       = aws_s3_bucket.lab.id
  key          = "hello.txt"
  content      = "Hello from the local S3 lab.\n"
  content_type = "text/plain"
}

data "aws_s3_object" "read_back" {
  bucket     = aws_s3_object.hello.bucket
  key        = aws_s3_object.hello.key
  depends_on = [aws_s3_object.hello]
}

output "read_back" {
  value = data.aws_s3_object.read_back.body

  precondition {
    condition     = data.aws_s3_object.read_back.body == "Hello from the local S3 lab.\n"
    error_message = "The S3 object did not read back with the expected lab text."
  }
}
