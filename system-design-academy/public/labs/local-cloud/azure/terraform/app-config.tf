# Labels are part of the data-plane key identity.
resource "terraform_data" "label" {
  for_each = {
    dev     = "https://dev.example.test/pay"
    staging = "https://stage.example.test/pay"
  }

  input = {
    url   = "https://azure:4577/devstoreaccount1-appconfig/kv/CheckoutEndpoint?api-version=2024-09-01&label=${each.key}"
    value = each.value
  }

  provisioner "local-exec" {
    command = "curl -fsS -X PUT -H 'Authorization: Bearer fake' -H 'Content-Type: application/json' --data '${jsonencode({ value = self.input.value })}' '${self.input.url}'"
  }

  provisioner "local-exec" {
    when    = destroy
    command = "curl -fsS -X DELETE -H 'Authorization: Bearer fake' '${self.input.url}'"
  }
}

output "result" {
  value = { for label, key in terraform_data.label : label => key.output.url }
}
