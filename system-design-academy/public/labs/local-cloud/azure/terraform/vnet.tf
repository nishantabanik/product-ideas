resource "azurerm_resource_group" "lab" {
  name     = "sda-vnet-rg"
  location = local.location
}

resource "azurerm_virtual_network" "lab" {
  name                = "sda-hub"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  address_space       = ["10.20.0.0/16"]
}

output "result" {
  value = azurerm_virtual_network.lab.address_space
}
