resource "azurerm_resource_group" "lab" {
  name     = "sda-identity-rg"
  location = local.location
}

resource "azurerm_user_assigned_identity" "lab" {
  name                = "sda-job-identity"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
}

output "result" {
  value = {
    client_id    = azurerm_user_assigned_identity.lab.client_id
    principal_id = azurerm_user_assigned_identity.lab.principal_id
    resource_id  = azurerm_user_assigned_identity.lab.id
  }
}
