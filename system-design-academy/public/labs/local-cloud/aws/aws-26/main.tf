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
    iam       = "http://127.0.0.1:4566"
    scheduler = "http://127.0.0.1:4566"
    sqs       = "http://127.0.0.1:4566"
    sts       = "http://127.0.0.1:4566"
  }
}

resource "aws_sqs_queue" "lab" {
  name = "sda-aws-26-target"
}

resource "aws_iam_role" "lab" {
  name               = "sda-aws-26-scheduler"
  assume_role_policy = "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"scheduler.amazonaws.com\"},\"Action\":\"sts:AssumeRole\"}]}"
}

resource "aws_scheduler_schedule" "lab" {
  name                = "sda-aws-26-hourly"
  group_name          = "default"
  schedule_expression = "rate(1 hour)"
  state               = "DISABLED"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_sqs_queue.lab.arn
    role_arn = aws_iam_role.lab.arn
  }
}
