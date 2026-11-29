resource "azurerm_resource_group" "lab" {
  name     = "sda-registry-rg"
  location = local.location
}

resource "azurerm_container_registry" "lab" {
  name                = "sdaworkerimages"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  sku                 = "Basic"
  admin_enabled       = false
}

output "result" {
  value = {
    login_server = azurerm_container_registry.lab.login_server
    admin        = azurerm_container_registry.lab.admin_enabled
  }
}
