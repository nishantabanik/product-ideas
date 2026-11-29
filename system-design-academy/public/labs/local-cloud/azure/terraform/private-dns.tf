resource "azurerm_resource_group" "lab" {
  name     = "sda-dns-rg"
  location = local.location
}

resource "azurerm_virtual_network" "lab" {
  name                = "sda-dns-net"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  address_space       = ["10.25.0.0/16"]
}

resource "azurerm_private_dns_zone" "lab" {
  name                = "workers.sda.test"
  resource_group_name = azurerm_resource_group.lab.name
}

resource "azurerm_private_dns_zone_virtual_network_link" "lab" {
  name                  = "workers"
  resource_group_name   = azurerm_resource_group.lab.name
  private_dns_zone_name = azurerm_private_dns_zone.lab.name
  virtual_network_id    = azurerm_virtual_network.lab.id
  registration_enabled  = false
}

resource "azurerm_private_dns_a_record" "lab" {
  name                = "api"
  zone_name           = azurerm_private_dns_zone.lab.name
  resource_group_name = azurerm_resource_group.lab.name
  ttl                 = 60
  records             = ["10.25.1.10"]
}

output "result" {
  value = {
    hostname = azurerm_private_dns_a_record.lab.fqdn
    records  = azurerm_private_dns_a_record.lab.records
    link     = azurerm_private_dns_zone_virtual_network_link.lab.name
  }
}
