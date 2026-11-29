resource "azurerm_resource_group" "lab" {
  name     = "sda-subnet-rg"
  location = local.location
}

resource "azurerm_virtual_network" "lab" {
  name                = "sda-tiered"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  address_space       = ["10.21.0.0/16"]
}

resource "azurerm_subnet" "lab" {
  for_each = {
    frontend = "10.21.1.0/24"
    backend  = "10.21.2.0/24"
  }
  name                 = each.key
  resource_group_name  = azurerm_resource_group.lab.name
  virtual_network_name = azurerm_virtual_network.lab.name
  address_prefixes     = [each.value]
}

output "result" {
  value = { for tier, subnet in azurerm_subnet.lab : tier => subnet.address_prefixes }
}
