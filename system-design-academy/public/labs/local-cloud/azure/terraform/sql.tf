resource "azurerm_resource_group" "lab" {
  name     = "sda-sql-rg"
  location = local.location
}

resource "azurerm_mssql_server" "lab" {
  name                         = "sda-orders-sql"
  resource_group_name          = azurerm_resource_group.lab.name
  location                     = azurerm_resource_group.lab.location
  version                      = "12.0"
  administrator_login          = "sqladmin"
  administrator_login_password = "LocalFloci_SQL123!"
  minimum_tls_version          = "1.2"
}

resource "azurerm_mssql_database" "lab" {
  name      = "orders"
  server_id = azurerm_mssql_server.lab.id
  sku_name  = "S0"
}

output "result" {
  value = azurerm_mssql_database.lab.id
}
