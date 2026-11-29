resource "azurerm_resource_group" "lab" {
  name     = "sda-nsg-rg"
  location = local.location
}

resource "azurerm_network_security_group" "lab" {
  name                = "sda-edge"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
}

resource "azurerm_network_security_rule" "lab" {
  for_each = {
    https = { priority = 100, port = "443", source = "*", access = "Allow" }
    ssh   = { priority = 200, port = "22", source = "10.0.0.0/8", access = "Allow" }
  }
  name                        = each.key
  priority                    = each.value.priority
  direction                   = "Inbound"
  access                      = each.value.access
  protocol                    = "Tcp"
  source_port_range           = "*"
  destination_port_range      = each.value.port
  source_address_prefix       = each.value.source
  destination_address_prefix  = "*"
  resource_group_name         = azurerm_resource_group.lab.name
  network_security_group_name = azurerm_network_security_group.lab.name
}

output "result" {
  value = { for name, rule in azurerm_network_security_rule.lab : name => rule.priority }
}
