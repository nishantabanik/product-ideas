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
    codebuild = "http://127.0.0.1:4566"
    iam       = "http://127.0.0.1:4566"
    sts       = "http://127.0.0.1:4566"
  }
}

resource "aws_iam_role" "lab" {
  name               = "sda-aws-28-codebuild"
  assume_role_policy = "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"codebuild.amazonaws.com\"},\"Action\":\"sts:AssumeRole\"}]}"
}

resource "aws_codebuild_project" "lab" {
  name         = "sda-aws-28-smoke"
  service_role = aws_iam_role.lab.arn

  source {
    type      = "NO_SOURCE"
    buildspec = jsonencode({ version = "0.2", phases = { build = { commands = ["echo academy-smoke"] } } })
  }

  artifacts {
    type = "NO_ARTIFACTS"
  }

  environment {
    compute_type = "BUILD_GENERAL1_SMALL"
    image        = "public.ecr.aws/docker/library/alpine:latest"
    type         = "LINUX_CONTAINER"
  }
}
