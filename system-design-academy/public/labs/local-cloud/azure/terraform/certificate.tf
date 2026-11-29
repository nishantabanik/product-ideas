resource "terraform_data" "certificate" {
  input = "https://azure:4577/devstoreaccount1-keyvault"

  provisioner "local-exec" {
    command = <<-EOT
      curl -fsS -o /dev/null -H 'Authorization: Bearer fake' -H 'Content-Type: application/json' \
        -d '{"policy":{"issuer":{"name":"Self"},"key_props":{"kty":"RSA","key_size":2048,"exportable":true,"reuse_key":false},"secret_props":{"contentType":"application/x-pkcs12"},"x509_props":{"subject":"CN=worker.sda.test","validity_months":3,"sans":{"dns_names":["worker.sda.test"]}}}}' \
        '${self.input}/certificates/sda-worker-cert/create?api-version=7.4'
    EOT
  }

  provisioner "local-exec" {
    when        = destroy
    interpreter = ["/bin/sh", "-ec"]
    command     = <<-EOT
      curl -fsS -o /dev/null -X DELETE -H 'Authorization: Bearer fake' '${self.input}/certificates/sda-worker-cert?api-version=7.4'
      curl -fsS -o /dev/null -X DELETE -H 'Authorization: Bearer fake' '${self.input}/deletedcertificates/sda-worker-cert?api-version=7.4'
    EOT
  }
}

output "result" {
  value = "${terraform_data.certificate.output}/certificates/sda-worker-cert?api-version=7.4"
}
