resource "azurerm_resource_group" "lab" {
  name     = "sda-prefix-rg"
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
  name                 = "sda-prefix"
  storage_account_name = azurerm_storage_account.lab.name
}

resource "azurerm_storage_blob" "reports" {
  for_each = {
    "2026/11/report.txt" = "November report"
    "2026/12/report.txt" = "December report"
  }
  name                   = each.key
  storage_account_name   = azurerm_storage_account.lab.name
  storage_container_name = azurerm_storage_container.lab.name
  type                   = "Block"
  source_content         = each.value
}

output "result" {
  value = keys(azurerm_storage_blob.reports)
}
