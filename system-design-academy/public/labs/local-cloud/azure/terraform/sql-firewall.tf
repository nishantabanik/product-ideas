resource "azurerm_resource_group" "lab" {
  name     = "sda-sql-network-rg"
  location = local.location
}

resource "azurerm_mssql_server" "lab" {
  name                         = "sda-filtered-sql"
  resource_group_name          = azurerm_resource_group.lab.name
  location                     = azurerm_resource_group.lab.location
  version                      = "12.0"
  administrator_login          = "sqladmin"
  administrator_login_password = "LocalFloci_SQL123!"
  minimum_tls_version          = "1.2"
}

resource "azurerm_mssql_firewall_rule" "lab" {
  name             = "documentation-range"
  server_id        = azurerm_mssql_server.lab.id
  start_ip_address = "192.0.2.20"
  end_ip_address   = "192.0.2.24"
}

output "result" {
  value = [azurerm_mssql_firewall_rule.lab.start_ip_address, azurerm_mssql_firewall_rule.lab.end_ip_address]
}
