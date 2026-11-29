resource "azurerm_resource_group" "event_hubs" {
  name     = "sda-event-hubs-rg"
  location = local.location
}

resource "azurerm_eventhub_namespace" "lab" {
  name                = "sda-event-hubs-ns"
  location            = azurerm_resource_group.event_hubs.location
  resource_group_name = azurerm_resource_group.event_hubs.name
  sku                 = "Standard"
  capacity            = 1
}

resource "azurerm_eventhub" "lab" {
  name                = "metrics"
  namespace_id        = azurerm_eventhub_namespace.lab.id
  partition_count     = 4
  message_retention   = 1
}

output "result" {
  value = {
    namespace = azurerm_eventhub_namespace.lab.name
    hub       = azurerm_eventhub.lab.name
    partitions = azurerm_eventhub.lab.partition_count
  }
}
