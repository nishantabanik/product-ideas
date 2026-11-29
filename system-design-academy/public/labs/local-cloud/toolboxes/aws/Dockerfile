FROM hashicorp/terraform:1.10.5 AS terraform

FROM public.ecr.aws/aws-cli/aws-cli:2.34.32
COPY --from=terraform /bin/terraform /usr/local/bin/terraform
WORKDIR /workspace
