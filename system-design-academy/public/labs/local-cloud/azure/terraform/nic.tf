resource "azurerm_resource_group" "lab" {
  name     = "sda-nic-rg"
  location = local.location
}

resource "azurerm_virtual_network" "lab" {
  name                = "sda-nic-net"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  address_space       = ["10.22.0.0/16"]
}

resource "azurerm_subnet" "lab" {
  name                 = "workers"
  resource_group_name  = azurerm_resource_group.lab.name
  virtual_network_name = azurerm_virtual_network.lab.name
  address_prefixes     = ["10.22.1.0/24"]
}

resource "azurerm_network_interface" "lab" {
  name                = "sda-worker-nic"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name

  ip_configuration {
    name                          = "workers"
    subnet_id                     = azurerm_subnet.lab.id
    private_ip_address_allocation = "Dynamic"
  }
}

output "result" {
  value = azurerm_network_interface.lab.private_ip_address
}
