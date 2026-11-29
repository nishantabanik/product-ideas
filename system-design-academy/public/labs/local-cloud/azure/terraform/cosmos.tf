# Cosmos NoSQL containers use the emulator's embedded data-plane API.
resource "terraform_data" "database" {
  input = "https://azure:4577/devstoreaccount1-cosmos/dbs"

  provisioner "local-exec" {
    command = "curl -fsS -H 'Content-Type: application/json' -d '{\"id\":\"sda-orders\"}' '${self.input}'"
  }

  provisioner "local-exec" {
    when    = destroy
    command = "curl -fsS -X DELETE '${self.input}/sda-orders'"
  }
}

resource "terraform_data" "container" {
  input = "${terraform_data.database.output}/sda-orders/colls"

  provisioner "local-exec" {
    command = "curl -fsS -H 'Content-Type: application/json' -d '{\"id\":\"orders\",\"partitionKey\":{\"paths\":[\"/customerId\"],\"kind\":\"Hash\"}}' '${self.input}'"
  }

  provisioner "local-exec" {
    when    = destroy
    command = "curl -fsS -X DELETE '${self.input}/orders'"
  }
}

output "result" {
  value = "${terraform_data.container.output}/orders"
}
