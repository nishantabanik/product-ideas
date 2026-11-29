resource "azurerm_resource_group" "lab" {
  name     = "sda-rbac-rg"
  location = local.location
}

resource "azurerm_user_assigned_identity" "lab" {
  name                = "sda-group-reader"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
}

resource "azurerm_role_assignment" "lab" {
  scope                = azurerm_resource_group.lab.id
  role_definition_name = "Reader"
  principal_id         = azurerm_user_assigned_identity.lab.principal_id
  principal_type       = "ServicePrincipal"
}

output "result" {
  value = {
    assignment = azurerm_role_assignment.lab.id
    principal  = azurerm_role_assignment.lab.principal_id
    scope      = azurerm_role_assignment.lab.scope
  }
}
