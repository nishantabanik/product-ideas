resource "terraform_data" "secret" {
  input = "https://azure:4577/devstoreaccount1-keyvault"

  provisioner "local-exec" {
    command     = <<-EOT
      curl -fsS -o /dev/null -X PUT -H 'Authorization: Bearer fake' -H 'Content-Type: application/json' -d '{"value":"fake-v1"}' '${self.input}/secrets/sda-checkout-token?api-version=7.4'
      curl -fsS -o /dev/null -X PUT -H 'Authorization: Bearer fake' -H 'Content-Type: application/json' -d '{"value":"fake-v2"}' '${self.input}/secrets/sda-checkout-token?api-version=7.4'
    EOT
    interpreter = ["/bin/sh", "-ec"]
  }

  provisioner "local-exec" {
    when        = destroy
    interpreter = ["/bin/sh", "-ec"]
    command     = <<-EOT
      curl -fsS -o /dev/null -X DELETE -H 'Authorization: Bearer fake' '${self.input}/secrets/sda-checkout-token?api-version=7.4'
      curl -fsS -o /dev/null -X DELETE -H 'Authorization: Bearer fake' '${self.input}/deletedsecrets/sda-checkout-token?api-version=7.4'
    EOT
  }
}

output "result" {
  value = "${terraform_data.secret.output}/secrets/sda-checkout-token/versions?api-version=7.4"
}
