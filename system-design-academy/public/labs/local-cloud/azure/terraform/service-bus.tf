resource "azurerm_resource_group" "service_bus" {
  name     = "sda-service-bus-rg"
  location = local.location
}

resource "azurerm_servicebus_namespace" "lab" {
  name                = "sda-service-bus-ns"
  location            = azurerm_resource_group.service_bus.location
  resource_group_name = azurerm_resource_group.service_bus.name
  sku                 = "Standard"
}

resource "azurerm_servicebus_queue" "lab" {
  name         = "orders"
  namespace_id = azurerm_servicebus_namespace.lab.id
  requires_duplicate_detection = true
  duplicate_detection_history_time_window = "PT10M"
}

output "result" {
  value = {
    namespace = azurerm_servicebus_namespace.lab.name
    queue     = azurerm_servicebus_queue.lab.name
    duplicate_window = azurerm_servicebus_queue.lab.duplicate_detection_history_time_window
  }
}
