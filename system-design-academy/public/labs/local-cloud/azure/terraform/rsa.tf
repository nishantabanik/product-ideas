resource "terraform_data" "rsa" {
  input = "https://azure:4577/devstoreaccount1-keyvault"

  provisioner "local-exec" {
    command = "curl -fsS -o /dev/null -H 'Authorization: Bearer fake' -H 'Content-Type: application/json' -d '{\"kty\":\"RSA\",\"key_size\":2048}' '${self.input}/keys/sda-envelope/create?api-version=7.4'"
  }

  provisioner "local-exec" {
    when        = destroy
    interpreter = ["/bin/sh", "-ec"]
    command     = <<-EOT
      curl -fsS -o /dev/null -X DELETE -H 'Authorization: Bearer fake' '${self.input}/keys/sda-envelope?api-version=7.4'
      curl -fsS -o /dev/null -X DELETE -H 'Authorization: Bearer fake' '${self.input}/deletedkeys/sda-envelope?api-version=7.4'
    EOT
  }
}

output "result" {
  value = "${terraform_data.rsa.output}/keys/sda-envelope?api-version=7.4"
}
