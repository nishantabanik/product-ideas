resource "azurerm_resource_group" "lab" {
  name     = "sda-blob-rg"
  location = local.location
}

resource "azurerm_storage_account" "lab" {
  name                     = "sdabloblab"
  resource_group_name      = azurerm_resource_group.lab.name
  location                 = azurerm_resource_group.lab.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

resource "azurerm_storage_container" "lab" {
  name                  = "sda-blob"
  storage_account_name  = azurerm_storage_account.lab.name
  container_access_type = "private"
}

resource "azurerm_storage_blob" "hello" {
  name                   = "hello.txt"
  storage_account_name   = azurerm_storage_account.lab.name
  storage_container_name = azurerm_storage_container.lab.name
  type                   = "Block"
  source_content         = "Hello from Floci Blob Storage."
  content_type           = "text/plain"
}

resource "terraform_data" "read_back" {
  input = azurerm_storage_blob.hello.id

  provisioner "local-exec" {
    command = "actual=$(curl -fsS 'https://azure:4577/sdabloblab/sda-blob/hello.txt') && test \"$actual\" = 'Hello from Floci Blob Storage.'"
  }
}

output "result" {
  value = azurerm_storage_blob.hello.url
}
