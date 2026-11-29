resource "azurerm_resource_group" "lab" {
  name     = "sda-copy-rg"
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
  for_each             = toset(["sda-inbox", "sda-archive"])
  name                 = each.key
  storage_account_name = azurerm_storage_account.lab.name
}

resource "azurerm_storage_blob" "inbox" {
  name                   = "invoice.txt"
  storage_account_name   = azurerm_storage_account.lab.name
  storage_container_name = azurerm_storage_container.lab["sda-inbox"].name
  type                   = "Block"
  source_content         = "Invoice 42"
}

resource "azurerm_storage_blob" "archive" {
  name                   = "invoice.txt"
  storage_account_name   = azurerm_storage_account.lab.name
  storage_container_name = azurerm_storage_container.lab["sda-archive"].name
  type                   = "Block"
  source_uri             = azurerm_storage_blob.inbox.url
}

output "result" {
  value = azurerm_storage_blob.archive.url
}
