resource "azurerm_resource_group" "lab" {
  name     = "sda-private-rg"
  location = local.location
}

resource "azurerm_virtual_network" "lab" {
  name                = "sda-private-net"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  address_space       = ["10.26.0.0/16"]
}

resource "azurerm_subnet" "lab" {
  name                 = "endpoints"
  resource_group_name  = azurerm_resource_group.lab.name
  virtual_network_name = azurerm_virtual_network.lab.name
  address_prefixes     = ["10.26.1.0/24"]
}

resource "azurerm_storage_account" "lab" {
  name                     = "sdaprivatelab"
  resource_group_name      = azurerm_resource_group.lab.name
  location                 = azurerm_resource_group.lab.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

resource "azurerm_private_dns_zone" "lab" {
  name                = "privatelink.blob.core.windows.net"
  resource_group_name = azurerm_resource_group.lab.name
}

resource "azurerm_private_dns_zone_virtual_network_link" "lab" {
  name                  = "storage"
  resource_group_name   = azurerm_resource_group.lab.name
  private_dns_zone_name = azurerm_private_dns_zone.lab.name
  virtual_network_id    = azurerm_virtual_network.lab.id
}

resource "azurerm_private_endpoint" "lab" {
  name                = "sda-blob-endpoint"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  subnet_id           = azurerm_subnet.lab.id

  private_service_connection {
    name                           = "blob"
    private_connection_resource_id = azurerm_storage_account.lab.id
    subresource_names              = ["blob"]
    is_manual_connection           = false
  }

  private_dns_zone_group {
    name                 = "storage"
    private_dns_zone_ids = [azurerm_private_dns_zone.lab.id]
  }
}

output "result" {
  value = {
    endpoint_id = azurerm_private_endpoint.lab.id
    target      = azurerm_storage_account.lab.id
    zone        = azurerm_private_dns_zone.lab.name
  }
}
