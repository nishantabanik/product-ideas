resource "azurerm_resource_group" "lab" {
  name     = "sda-table-rg"
  location = local.location
}

resource "azurerm_storage_account" "lab" {
  name                     = "sdabloblab"
  resource_group_name      = azurerm_resource_group.lab.name
  location                 = azurerm_resource_group.lab.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

resource "azurerm_storage_table" "lab" {
  name                 = "sdainventory"
  storage_account_name = azurerm_storage_account.lab.name
}

resource "azurerm_storage_table_entity" "lab" {
  for_each = {
    "warehouse-a" = "12"
    "warehouse-b" = "4"
  }
  storage_account_name = azurerm_storage_account.lab.name
  table_name           = azurerm_storage_table.lab.name
  partition_key        = each.key
  row_key              = "SKU-42"
  entity               = { Quantity = each.value }
}

output "result" {
  value = { for partition, item in azurerm_storage_table_entity.lab : partition => item.entity.Quantity }
}
