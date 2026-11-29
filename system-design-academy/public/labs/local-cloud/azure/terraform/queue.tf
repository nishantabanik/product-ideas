resource "azurerm_resource_group" "lab" {
  name     = "sda-queue-rg"
  location = local.location
}

resource "azurerm_storage_account" "lab" {
  name                     = "sdabloblab"
  resource_group_name      = azurerm_resource_group.lab.name
  location                 = azurerm_resource_group.lab.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

resource "azurerm_storage_queue" "lab" {
  for_each             = toset(["sda-jobs", "sda-retry"])
  name                 = each.key
  storage_account_name = azurerm_storage_account.lab.name
}

output "result" {
  value = keys(azurerm_storage_queue.lab)
}
