resource "azurerm_resource_group" "lab" {
  name     = "sda-vm-rg"
  location = local.location
}

resource "azurerm_virtual_network" "lab" {
  name                = "sda-vm-net"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name
  address_space       = ["10.27.0.0/16"]
}

resource "azurerm_subnet" "lab" {
  name                 = "workers"
  resource_group_name  = azurerm_resource_group.lab.name
  virtual_network_name = azurerm_virtual_network.lab.name
  address_prefixes     = ["10.27.1.0/24"]
}

resource "azurerm_network_interface" "lab" {
  name                = "sda-vm-nic"
  location            = azurerm_resource_group.lab.location
  resource_group_name = azurerm_resource_group.lab.name

  ip_configuration {
    name                          = "internal"
    subnet_id                     = azurerm_subnet.lab.id
    private_ip_address_allocation = "Dynamic"
  }
}

resource "azurerm_linux_virtual_machine" "lab" {
  name                            = "sda-worker"
  resource_group_name             = azurerm_resource_group.lab.name
  location                        = azurerm_resource_group.lab.location
  size                            = "Standard_B1s"
  admin_username                  = "azureuser"
  admin_password                  = "LocalFloci_VM123!"
  disable_password_authentication = false
  network_interface_ids           = [azurerm_network_interface.lab.id]

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "Standard_LRS"
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "0001-com-ubuntu-server-jammy"
    sku       = "22_04-lts"
    version   = "latest"
  }
}

output "result" {
  value = azurerm_linux_virtual_machine.lab.id
}
