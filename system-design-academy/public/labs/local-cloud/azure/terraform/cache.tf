resource "azurerm_resource_group" "lab" {
  name     = "sda-cache-rg"
  location = local.location
}

resource "azurerm_redis_cache" "lab" {
  name                = "sda-session-cache"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  capacity            = 0
  family              = "C"
  sku_name            = "Basic"
  minimum_tls_version = "1.2"
  enable_non_ssl_port = false
}

output "result" {
  value = {
    hostname     = azurerm_redis_cache.lab.hostname
    non_ssl_port = azurerm_redis_cache.lab.enable_non_ssl_port
    minimum_tls  = azurerm_redis_cache.lab.minimum_tls_version
  }
}
