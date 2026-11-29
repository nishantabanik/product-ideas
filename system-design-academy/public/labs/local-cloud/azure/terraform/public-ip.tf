resource "azurerm_resource_group" "lab" {
  name     = "sda-ip-rg"
  location = local.location
}

resource "azurerm_public_ip" "lab" {
  name                = "sda-edge-ip"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  allocation_method   = "Static"
  sku                 = "Standard"
}

output "result" {
  value = {
    address    = azurerm_public_ip.lab.ip_address
    allocation = azurerm_public_ip.lab.allocation_method
    sku        = azurerm_public_ip.lab.sku
  }
}
