resource "azurerm_resource_group" "lab" {
  name     = "sda-deployment-rg"
  location = local.location
}

resource "azurerm_resource_group_template_deployment" "lab" {
  name                = "sda-identity-template"
  resource_group_name = azurerm_resource_group.lab.name
  deployment_mode     = "Incremental"
  parameters_content  = jsonencode({ identityName = { value = "sda-template-identity" } })

  template_content = jsonencode({
    "$schema"      = "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#"
    contentVersion = "1.0.0.0"
    parameters     = { identityName = { type = "string" } }
    resources = [{
      type       = "Microsoft.ManagedIdentity/userAssignedIdentities"
      apiVersion = "2023-01-31"
      name       = "[parameters('identityName')]"
      location   = "[resourceGroup().location]"
    }]
    outputs = {
      identityName = { type = "string", value = "[parameters('identityName')]" }
    }
  })
}

output "result" {
  value = jsondecode(azurerm_resource_group_template_deployment.lab.output_content).identityName.value
}
