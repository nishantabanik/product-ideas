FROM hashicorp/terraform:1.10.5 AS terraform

FROM mcr.microsoft.com/azure-cli:latest
RUN tdnf install -y socat curl jq ca-certificates && tdnf clean all
COPY --from=terraform /bin/terraform /usr/local/bin/terraform
COPY academy-azure-init.sh /usr/local/bin/academy-azure-init
RUN chmod +x /usr/local/bin/academy-azure-init
WORKDIR /workspace
