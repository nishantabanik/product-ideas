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
    dynamodb = "http://127.0.0.1:4566"
    iam      = "http://127.0.0.1:4566"
    sts      = "http://127.0.0.1:4566"
  }
}

resource "aws_dynamodb_table" "lab" {
  name         = "sda-aws-08-revisions"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "doc_id"
  range_key    = "revision"

  attribute {
    name = "doc_id"
    type = "S"
  }

  attribute {
    name = "revision"
    type = "N"
  }
}

resource "aws_dynamodb_table_item" "revision" {
  for_each   = toset(["1", "2", "10"])
  table_name = aws_dynamodb_table.lab.name
  hash_key   = aws_dynamodb_table.lab.hash_key
  range_key  = aws_dynamodb_table.lab.range_key
  item       = jsonencode({ doc_id = { S = "doc-a" }, revision = { N = each.key } })
}
