# Local S3 with Terraform

Use the AWS setup on the Academy Local Cloud Labs page. It starts Floci at `http://localhost:4566`. Install Terraform and `uv`.

Save `main.tf` in a fresh folder, then run `terraform init`, `terraform plan -out=local.plan`, and `terraform apply local.plan`. The provider uses fake credentials.

Verify by reading the uploaded object:

```sh
AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_DEFAULT_REGION=us-east-1 \
AWS_EC2_METADATA_DISABLED=true uvx --from awscli==1.46.3 aws s3 cp \
  s3://local-s3-lab/hello.txt - --endpoint-url http://127.0.0.1:4566
```

Expect `Hello from the local S3 lab.` Remove both resources with `terraform destroy`.

Verified locally with Floci AWS 2.5.0 and AWS provider 5.100.0.
