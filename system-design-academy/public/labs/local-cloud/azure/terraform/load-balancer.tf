resource "azurerm_resource_group" "lab" {
  name     = "sda-lb-rg"
  location = local.location
}

resource "azurerm_public_ip" "lab" {
  name                = "sda-lb-ip"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  allocation_method   = "Static"
  sku                 = "Standard"
}

resource "azurerm_lb" "lab" {
  name                = "sda-tcp"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  sku                 = "Standard"

  frontend_ip_configuration {
    name                 = "frontend"
    public_ip_address_id = azurerm_public_ip.lab.id
  }
}

resource "azurerm_lb_backend_address_pool" "lab" {
  name            = "workers"
  loadbalancer_id = azurerm_lb.lab.id
}

resource "azurerm_lb_probe" "lab" {
  name            = "worker-health"
  loadbalancer_id = azurerm_lb.lab.id
  port            = 8080
}

resource "azurerm_lb_rule" "lab" {
  name                           = "forward"
  loadbalancer_id                = azurerm_lb.lab.id
  protocol                       = "Tcp"
  frontend_port                  = 80
  backend_port                   = 8080
  frontend_ip_configuration_name = "frontend"
  backend_address_pool_ids       = [azurerm_lb_backend_address_pool.lab.id]
  probe_id                       = azurerm_lb_probe.lab.id
}

output "result" {
  value = {
    from       = azurerm_lb_rule.lab.frontend_port
    to         = azurerm_lb_rule.lab.backend_port
    probe_port = azurerm_lb_probe.lab.port
  }
}
