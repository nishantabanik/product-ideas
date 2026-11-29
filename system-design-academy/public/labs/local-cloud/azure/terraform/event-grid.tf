resource "azurerm_resource_group" "lab" {
  name     = "sda-grid-rg"
  location = local.location
}

resource "azurerm_eventgrid_topic" "lab" {
  name                = "sda-order-events"
  resource_group_name = azurerm_resource_group.lab.name
  location            = azurerm_resource_group.lab.location
  input_schema        = "CloudEventSchemaV1_0"
}

output "result" {
  value = {
    schema   = azurerm_eventgrid_topic.lab.input_schema
    endpoint = azurerm_eventgrid_topic.lab.endpoint
  }
}
