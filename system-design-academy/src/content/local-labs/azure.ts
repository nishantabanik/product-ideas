import type { LocalCloudLab } from './types'

const assets = '/labs/local-cloud/azure'
const compose = 'docker compose -f compose.yaml -f toolbox.yaml'
const toolbox = `${compose} run --rm azure-terraform`
const tf = `${toolbox} terraform`
const azurePath = '/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/floci-local'
const createGuiGroup = `If it does not already exist, create the local GUI resource group from a terminal: curl -fsS -X PUT -H 'Authorization: Bearer fake' -H 'Content-Type: application/json' -d '{"location":"eastus"}' 'http://127.0.0.1:4577${azurePath}?api-version=2021-04-01'`
const removeGuiGroup = `If this lab created floci-local, and you have deleted all its lab resources, remove that group: curl -fsS -X DELETE -H 'Authorization: Bearer fake' 'http://127.0.0.1:4577${azurePath}?api-version=2021-04-01'`
const readResultUrl = `${toolbox} curl -fsS -H 'Authorization: Bearer fake' "$(${tf} output -raw result)"`

type AzureExercise = {
  slug: string
  file?: string
  terraformStatus?: 'supported' | 'unverified'
  title: string
  service: string
  summary: string
  minutes: number
  gui: string[]
  guiGroup?: boolean
  verify: string[]
  notes?: string[]
}

function azureLab(exercise: AzureExercise): LocalCloudLab {
  return {
    id: `azure-${exercise.slug}-local`,
    provider: 'azure',
    title: exercise.title,
    summary: exercise.summary,
    minutes: exercise.minutes,
    services: [exercise.service, 'Local emulator'],
    gui: {
      status: 'partial',
      steps: [
        'Start the Azure and console services with docker compose --profile azure up -d azure console, open http://127.0.0.1:4500, and choose Azure in Settings.',
        ...(exercise.guiGroup ? [createGuiGroup] : []),
        ...exercise.gui,
        ...(exercise.guiGroup ? [removeGuiGroup] : []),
      ],
    },
    terraform: {
      status: exercise.terraformStatus ?? 'unverified',
      summary: exercise.terraformStatus === 'supported'
        ? 'End-to-end tested with the pinned Azure emulator and AzureRM 3.117.1 using fake credentials: apply, blob read-back and destroy.'
        : 'Targets the pinned Azure emulator with AzureRM 3.117.1 and fake credentials. Apply, verification and destroy await a live emulator run.',
      configuration: 'Save all six downloads in one fresh working folder, preserving their filenames. Download only this lab’s exercise .tf file alongside provider.tf. Run commands from that folder. Use one Azure lab stack at a time on ports 4500 and 4577.',
      files: [
        { path: '/labs/local-cloud/compose.yaml', label: 'Provider emulator Compose file' },
        { path: `${assets}/toolbox.yaml`, label: 'Azure toolbox Compose override' },
          { path: `${assets}/toolbox/Dockerfile.azure`, label: 'Azure toolbox Dockerfile' },
          { path: `${assets}/toolbox/azure-entrypoint.sh`, label: 'Azure toolbox entrypoint' },
        { path: `${assets}/provider.tf`, label: 'Local AzureRM provider configuration' },
        { path: `${assets}/terraform/${exercise.file ?? `${exercise.slug}.tf`}`, label: 'Lab Terraform resources' },
      ],
      initialize: [
        `${compose} --profile azure up -d azure console`,
        `${compose} --profile azure-toolbox build azure-terraform`,
        `${tf} init`,
      ],
      apply: [`${tf} plan -out=local.plan`, `${tf} apply local.plan`],
      verify: [`${tf} output result`, ...exercise.verify],
      destroy: [
        `${tf} destroy`,
        `${tf} state list`,
        '# Expected: no remaining state addresses. After checking cleanup, stop this lab stack:',
        `${compose} --profile azure down`,
      ],
    },
    pulumi: {
      status: 'unverified',
      summary: 'No Pulumi program is provided for this exercise.',
      files: [],
      initialize: [],
      apply: [],
      verify: [],
      destroy: [],
    },
    notes: [
      'The GUI steps are based on the stock provider console source; they have not been run against the pinned emulator.',
      'Use only the lab’s fake data. TLS trust and storage hostname forwarding are confined to the disposable Terraform container.',
      'Finish cleanup before switching paths, especially for exercises using the console’s default storage or vault namespace.',
      ...(exercise.notes ?? []),
    ],
  }
}

export const azureBlobLab = azureLab({
  slug: 'blob',
  terraformStatus: 'supported',
    file: 'main.tf',
  title: 'Azure Blob Storage: Create, Upload, Read Back',
  service: 'Azure Blob Storage',
  summary: 'Round-trip a block blob and compare the downloaded text against the original.',
  minutes: 30,
  gui: [
    'Open Storage, choose Create container, and enter sda-blob. The console is configured to show the lab’s sdabloblab storage account.',
    'Select the container, upload hello.txt containing “Hello from the Azure Blob lab.”, download it, and compare the bytes.',
    'Delete hello.txt and then delete the container. Refresh the container list to confirm it is gone.',
  ],
  verify: [
    `${toolbox} curl -fsS 'https://azure:4577/sdabloblab/sda-blob/hello.txt'`,
    '# Expected body: Hello from the Azure Blob lab.',
  ],
  notes: ['Terraform creates a separate storage account; container creation and blob transfer use the isolated storage hostname forwarding.'],
})

export const azureLabs: LocalCloudLab[] = [
  azureBlobLab,
  azureLab({
    slug: 'blob-prefix',
    title: 'Browse Blob Storage by Prefix',
    service: 'Azure Blob Storage',
    summary: 'Group reports by month with slash-delimited blob keys, then prove identical basenames stay separate.',
    minutes: 25,
    gui: [
      'In Storage create sda-prefix. Upload a report.txt with “November report” using the prefix 2026/11, and a second report.txt with “December report” using 2026/12.',
      'Open each prefix and download its report.txt. Expect only the matching month’s report under each prefix.',
      'Delete both blobs before deleting sda-prefix; refresh to confirm it disappears.',
    ],
    verify: [
      `${toolbox} curl -fsS 'https://azure:4577/sdabloblab/sda-prefix?restype=container&comp=list&prefix=2026%2F11%2F'`,
      '# Expected: the Terraform output has both keys; the prefix-filtered listing has only 2026/11/report.txt.',
    ],
  }),
  azureLab({
    slug: 'blob-copy',
    title: 'Copy a Blob into an Archive Container',
    service: 'Azure Blob Storage',
    summary: 'Copy an invoice across containers and check that the source is retained.',
    minutes: 25,
    gui: [
      'In Storage create sda-inbox and sda-archive. Upload invoice.txt containing “Invoice 42” into sda-inbox.',
      'Use the object’s Copy action, choose sda-archive as the destination, and leave the key invoice.txt. Download both copies and compare their contents.',
      'Delete both invoice blobs, then delete both containers.',
    ],
    verify: [
      `${toolbox} curl -fsS 'https://azure:4577/sdabloblab/sda-inbox/invoice.txt' 'https://azure:4577/sdabloblab/sda-archive/invoice.txt'`,
      '# Expected: both responses contain Invoice 42; the inbox object still exists.',
    ],
    notes: ['The Terraform copy must resolve its source inside the Compose network; source URI interoperability remains unverified.'],
  }),
  azureLab({
    slug: 'queue',
    title: 'Separate Work and Retry Storage Queues',
    service: 'Azure Queue Storage',
    summary: 'Provision distinct queue endpoints for fresh jobs and retries.',
    minutes: 20,
    gui: [
      'In Storage Queues create sda-jobs and sda-retry. Search for sda- and open each row to confirm the names refer to separate queues.',
      'Delete only sda-retry and refresh: sda-jobs should remain. Delete sda-jobs to finish.',
    ],
    verify: ['# Expected: Terraform lists sda-jobs and sda-retry. This topology does not move or replay messages.'],
  }),
  azureLab({
    slug: 'table',
    title: 'Reuse a Row Key Across Table Partitions',
    service: 'Azure Table Storage',
    summary: 'Use warehouse IDs as partition keys so the same SKU can hold different quantities.',
    minutes: 25,
    gui: [
      'In Storage Tables choose Create table and enter sdainventory. Inspect its row and confirm the table name.',
      'Delete the table and check that it is gone. The stock UI has table CRUD; use Terraform to exercise entity keys and quantities.',
    ],
    verify: ['# Expected: warehouse-a has quantity 12 and warehouse-b has quantity 4; both entries use RowKey SKU-42.'],
  }),
  azureLab({
    slug: 'vnet',
    title: 'Reserve an Azure VNet Address Space',
    service: 'Azure Virtual Network',
    summary: 'Reserve a hub CIDR and inspect the space before subdividing it.',
    minutes: 20,
    guiGroup: true,
    gui: [
      'In Networking choose Create VNet, enter sda-hub in floci-local, and set Address Space (CIDR) to 10.20.0.0/16. Leave both first-subnet fields empty.',
      'Inspect the VNet and compare the displayed CIDR and subnet count. Expect 10.20.0.0/16 and zero subnets.',
      'Delete the VNet and refresh Networking.',
    ],
    verify: ['# Expected: one address space, 10.20.0.0/16.'],
  }),
  azureLab({
    slug: 'subnet',
    title: 'Split a VNet into Frontend and Backend Subnets',
    service: 'Azure Virtual Network',
    summary: 'Allocate non-overlapping subnet ranges inside a larger VNet.',
    minutes: 25,
    guiGroup: true,
    gui: [
      'In Networking create sda-tiered in floci-local, with address space 10.21.0.0/16 and first subnet frontend at 10.21.1.0/24.',
      'Inspect the VNet and confirm its first subnet is inside the parent range. The create form takes one subnet; Terraform adds both.',
      'Delete the GUI-created VNet and refresh to confirm that it is gone.',
    ],
    verify: ['# Expected: frontend is 10.21.1.0/24 and backend is 10.21.2.0/24.'],
  }),
  azureLab({
    slug: 'nic',
    title: 'Read a Worker NIC’s Dynamic Private IP',
    service: 'Azure Virtual Network',
    summary: 'Attach a standalone network interface to a worker subnet and inspect the address returned by the emulator.',
    minutes: 25,
    gui: [
      'After Terraform apply, open Networking and inspect sda-nic-net. Confirm that workers is shown inside 10.22.0.0/16.',
      'The stock UI has no NIC explorer. Compare the VNet details with the NIC address from Terraform, then destroy and refresh to check the VNet is gone.',
    ],
    verify: ['# Expected: a nonempty private IP in the worker subnet 10.22.1.0/24. No network traffic is sent.'],
  }),
  azureLab({
    slug: 'nsg',
    title: 'Compare Inbound NSG Rules and Priorities',
    service: 'Azure Network Security Groups',
    summary: 'Model public HTTPS and private-source SSH as separate rules with explicit priorities.',
    minutes: 25,
    gui: [
      'Open Azure Networking and confirm the stock explorer lists VNets. It does not expose NSG lists, rule editing, or packet evaluation.',
      'Use the Terraform rule result for this exercise and destroy the two rules with the NSG.',
    ],
    verify: ['# Expected: https is priority 100 on TCP 443; ssh is priority 200 on TCP 22 from 10.0.0.0/8. Neither rule is attached to a NIC or subnet.'],
  }),
  azureLab({
    slug: 'public-ip',
    title: 'Reserve a Static Public IP Without Attaching It',
    service: 'Azure Public IP',
    summary: 'Inspect the allocation method and SKU of an unattached public IP resource.',
    minutes: 20,
    gui: [
      'Check the Azure Networking service list: the pinned console exposes VNets but no Public IP resource editor or inventory.',
      'Use Terraform to inspect and remove the IP allocation. Do not connect to the displayed address; it is emulator metadata.',
    ],
    verify: ['# Expected: allocation Static, SKU Standard, and an emulator-assigned address if the runtime populates it.'],
  }),
  azureLab({
    slug: 'load-balancer',
    title: 'Wire a TCP Load Balancer Rule and Health Probe',
    service: 'Azure Load Balancer',
    summary: 'Map a public TCP frontend port to a worker port and a separate probe configuration.',
    minutes: 30,
    gui: [
      'Open the Azure service picker. The stock version has no Azure Load Balancing editor; no frontend, pool, probe, or forwarding rule can be configured there.',
      'Verify and destroy the topology through Terraform. The backend pool is intentionally empty.',
    ],
    verify: ['# Expected: TCP frontend 80 maps to backend 8080; the probe also checks port 8080. This is ARM configuration only.'],
  }),
  azureLab({
    slug: 'application-gateway',
    title: 'Model an HTTP Application Gateway Listener',
    service: 'Azure Application Gateway',
    summary: 'Connect an HTTP listener to backend HTTP settings and a named routing rule.',
    minutes: 35,
    gui: [
      'After Terraform apply, open Networking, inspect sda-gateway-net and confirm subnet gateway exists. This subnet is dedicated to the gateway.',
      'The stock UI does not show listener or rule forms. Inspect those through Terraform, destroy the topology, and refresh the VNet list.',
    ],
    verify: [
      `${tf} state show azurerm_application_gateway.lab`,
      '# Expected: http-listener on port 80, backend HTTP port 8080, and default-http with priority 100. No backend traffic is served.',
    ],
  }),
  azureLab({
    slug: 'private-dns',
    title: 'Link a Private DNS Zone to a VNet',
    service: 'Azure Private DNS',
    summary: 'Create a private API name with a manual A record and a VNet link.',
    minutes: 30,
    gui: [
      'After Terraform apply, inspect sda-dns-net in Networking and note its 10.25.0.0/16 range.',
      'The console has no Azure private zone or record editor. Confirm the linked record with Terraform, then destroy and refresh the VNet list.',
    ],
    verify: ['# Expected: api.workers.sda.test points to 10.25.1.10, link workers exists, and registration is disabled. This is not a host DNS test.'],
  }),
  azureLab({
    slug: 'private-endpoint',
    title: 'Connect a Blob Storage Account Through Private Link',
    service: 'Azure Private Link',
    summary: 'Model a private endpoint for the blob subresource and attach its private DNS zone group.',
    minutes: 35,
    gui: [
      'After Terraform apply, inspect sda-private-net in Networking and confirm it contains the endpoints subnet.',
      'The console does not expose private endpoint or zone-group forms. Verify those resources in Terraform, destroy them, and refresh the VNet list.',
    ],
    verify: ['# Expected: endpoint sda-blob-endpoint targets sdaprivatelab and uses privatelink.blob.core.windows.net. No actual private traffic is routed.'],
  }),
  azureLab({
    slug: 'vm',
    title: 'Cycle a Local Linux VM’s Power State',
    service: 'Azure Virtual Machines',
    summary: 'Observe how the emulator represents VM power without booting a guest.',
    minutes: 30,
    guiGroup: true,
    gui: [
      'In Compute choose Create VM. Enter sda-worker in floci-local, select Standard_B1s and Ubuntu 22.04, then inspect the VM.',
      'Use Stop and refresh until it shows stopped. Use Start and confirm it returns to running.',
      'Delete the VM and refresh. There is no guest SSH session in this control-plane lab.',
    ],
    verify: ['# Expected: an ARM ID ending in /virtualMachines/sda-worker; the GUI path exercises simulated power actions.'],
  }),
  azureLab({
    slug: 'identity',
    title: 'Distinguish a Managed Identity’s Client and Principal IDs',
    service: 'Azure Managed Identity',
    summary: 'Create a user-assigned identity and trace the three identifiers used by clients, RBAC and ARM.',
    minutes: 20,
    guiGroup: true,
    gui: [
      'In Identity create user-assigned identity sda-job-identity in floci-local, East US.',
      'Inspect the identity; compare Client ID, Principal ID and the full ARM resource ID. Delete the identity and refresh.',
    ],
    verify: ['# Expected: client_id and principal_id are distinct GUIDs, and the resource_id ends in /userAssignedIdentities/sda-job-identity.'],
  }),
  azureLab({
    slug: 'rbac',
    title: 'Grant a Managed Identity Reader at Resource-Group Scope',
    service: 'Azure RBAC',
    summary: 'Connect a generated principal to a built-in role and read back the exact assignment scope.',
    minutes: 25,
    gui: [
      'After Terraform apply, inspect sda-group-reader in Identity. Copy its Principal ID and compare it to the Terraform assignment’s principal.',
      'Stock Identity has no role-assignment editor. Destroy with Terraform to remove the role assignment before the identity, then refresh Identity.',
    ],
    verify: ['# Expected: a role-assignment ID under sda-rbac-rg scoped to that group and associated with sda-group-reader. The emulator stores the assignment without enforcing Reader access.'],
  }),
  azureLab({
    slug: 'registry',
    title: 'Provision a Registry With the Admin User Disabled',
    service: 'Azure Container Registry',
    summary: 'Inspect a registry’s SKU, login server and administrative access flag without pushing an image.',
    minutes: 20,
    guiGroup: true,
    gui: [
      'In Container Registry choose Create registry. Enter sdaworkerimages in floci-local, select Basic and set Admin User to Disabled.',
      'Inspect the registry for the login server and disabled Admin User, then delete the registry and refresh.',
    ],
    verify: ['# Expected: a login-server name and admin = false. No image push or pull is part of this mocked ARM workflow.'],
  }),
  azureLab({
    slug: 'cache',
    title: 'Inspect a Basic Redis Cache’s Connection Settings',
    service: 'Azure Cache for Redis',
    summary: 'Provision a Redis resource and compare its hostname and transport settings.',
    minutes: 25,
    guiGroup: true,
    gui: [
      'In Cache create Basic cache sda-session-cache in floci-local, East US. Inspect the SKU, hostname and reported port.',
      'Delete the cache and refresh the list. The GUI exposes the cache model; Terraform also sets minimum TLS and non-SSL port configuration.',
    ],
    verify: ['# Expected: a hostname, minimum_tls = 1.2 and non_ssl_port = false. Redis is mocked; do not attempt a Redis connection.'],
  }),
  azureLab({
    slug: 'sql',
    title: 'Create a SQL Logical Server and an Orders Database',
    service: 'Azure SQL Database',
    summary: 'Distinguish the logical server’s ARM identity from a child database and its SKU.',
    minutes: 25,
    guiGroup: true,
    gui: [
      'In Database select Azure SQL Database and create the server sda-orders-sql, with sqladmin and the fake password LocalAzure_SQL123!. Inspect the server name and provisioning state.',
      'This stack has no SQL engine; the stock database explorer cannot create or query rows here. Terraform provisions the database ARM resource.',
      'Delete the GUI-created server and refresh Database.',
    ],
    verify: ['# Expected: database ID ends in /servers/sda-orders-sql/databases/orders.'],
  }),
  azureLab({
    slug: 'sql-firewall',
    title: 'Limit a SQL Firewall Rule to a Small IP Range',
    service: 'Azure SQL Database',
    summary: 'Attach an explicit start and end IP to a SQL logical server rule.',
    minutes: 25,
    gui: [
      'Stock Database has no SQL firewall-rule form. To see the parent server in the GUI, set FLOCI_AZURE_RESOURCE_GROUP to sda-sql-network-rg on the console service before starting this lab.',
      'After Terraform apply, open Database, filter to Azure SQL Database, and inspect sda-filtered-sql. Review the child rule in Terraform, then destroy and confirm the server is gone.',
    ],
    verify: ['# Expected: start 192.0.2.20 and end 192.0.2.24. These documentation addresses are never used for network tests.'],
  }),
  azureLab({
    slug: 'event-grid',
    title: 'Choose CloudEvents for an Event Grid Topic',
    service: 'Azure Event Grid',
    summary: 'Create a topic with an explicit wire schema and inspect the empty subscription collection.',
    minutes: 25,
    guiGroup: true,
    gui: [
      'In Events create topic sda-order-events in floci-local, East US, with Event Schema CloudEventSchemaV1_0.',
      'Inspect the topic’s schema and endpoint. Open Event subscriptions and expect an empty list for the new topic.',
      'Delete the topic and refresh Events.',
    ],
    verify: ['# Expected: CloudEventSchemaV1_0 and a nonempty topic endpoint. No event is published or delivered.'],
  }),
  azureLab({
    slug: 'event-hubs',
    title: 'Size an Event Hub’s Partitions and Retention',
    service: 'Azure Event Hubs',
    summary: 'Declare an Event Hubs namespace and a four-partition telemetry stream.',
    minutes: 25,
    gui: [
      'In Streams create namespace sda-gui-telemetry and inspect its reported status. The stock form manages namespaces; it does not set stream partitions or retention.',
      'Delete the GUI namespace and confirm it is removed. Use Terraform for the ARM stream topology.',
    ],
    verify: ['# Expected: metrics has four partitions and one day of retention. No AMQP producer, broker or consumer is exercised.'],
  }),
  azureLab({
    slug: 'service-bus',
    title: 'Configure Service Bus Duplicate Detection',
    service: 'Azure Service Bus',
    summary: 'Provision a Standard namespace and a queue with a ten-minute duplicate history window.',
    minutes: 25,
    gui: [
      'In Messaging create namespace sda-gui-command-bus and inspect it. The stock UI creates namespaces; queue settings are outside its form.',
      'Delete the GUI namespace, refresh Messaging and use Terraform to inspect the queue’s stored settings.',
    ],
    verify: ['# Expected: queue orders with dedup_window PT10M. Mocked Service Bus does not prove message deduplication.'],
  }),
  azureLab({
    slug: 'cosmos',
    title: 'Partition Cosmos DB Orders by Customer',
    service: 'Azure Cosmos DB',
    summary: 'Use a business identifier as a Cosmos container partition key.',
    minutes: 30,
    gui: [
      'In NoSQL create database sda-orders. Open the database and create container orders with Partition Key Path /customerId.',
      'Open Items, add {"id":"order-42","customerId":"customer-a","total":24}, and query SELECT * FROM c WHERE c.customerId = "customer-a". Expect order-42.',
      'Delete the item, container and database, in that order. Refresh NoSQL to confirm the database is gone.',
    ],
    verify: [readResultUrl, '# Expected: the returned container is orders and its partitionKey.paths contains /customerId.'],
    notes: ['Terraform calls the embedded Cosmos data-plane API. Terraform tracks the requests; remote drift is not detected automatically.'],
  }),
  azureLab({
    slug: 'app-config',
    title: 'Separate Checkout Settings With App Configuration Labels',
    service: 'Azure App Configuration',
    summary: 'Store one key under two labels and read back the correct endpoint for each environment.',
    minutes: 25,
    gui: [
      'In Configuration create key CheckoutEndpoint with label dev and value https://dev.example.test/pay. Add the same key with label staging and value https://stage.example.test/pay.',
      'Inspect both rows and confirm each label resolves to the intended value. Delete only staging, check that dev remains, then delete dev.',
    ],
    verify: [
      `${toolbox} curl -fsS -H 'Authorization: Bearer fake' 'https://azure:4577/devstoreaccount1-appconfig/kv/CheckoutEndpoint?api-version=2024-09-01&label=dev'`,
      `${toolbox} curl -fsS -H 'Authorization: Bearer fake' 'https://azure:4577/devstoreaccount1-appconfig/kv/CheckoutEndpoint?api-version=2024-09-01&label=staging'`,
      '# Expected: the dev response contains dev.example.test and the staging response contains stage.example.test.',
    ],
    notes: ['Terraform calls the local data-plane API and does not detect remote drift automatically. The example URLs are stored as strings and are never called.'],
  }),
  azureLab({
    slug: 'secret',
    title: 'Inspect Key Vault Secret Version History',
    service: 'Azure Key Vault Secrets',
    summary: 'Compare secret version metadata and distinguish soft delete from purge.',
    minutes: 25,
    gui: [
      'In Secrets create sda-checkout-token with fake value fake-v1. Open its metadata and versions.',
      'Update properties to set Content Type to text/plain and inspect the version metadata. Terraform’s two PUT operations exercise creation of two distinct versions.',
      'Soft-delete the secret, change View to Deleted secrets, confirm the name, then purge it.',
    ],
    verify: [readResultUrl, '# Expected: the versions response lists two distinct IDs for sda-checkout-token.'],
    notes: ['Terraform calls the local vault data-plane API. Never substitute real secrets for the fake values.'],
  }),
  azureLab({
    slug: 'rsa',
    title: 'Round-Trip a Message With a Key Vault RSA Key',
    service: 'Azure Key Vault Keys',
    summary: 'Manage an RSA key and use the console’s encrypt and decrypt operations on a sample string.',
    minutes: 25,
    gui: [
      'In Key Management create sda-envelope with shape RSA 2048.',
      'Select the key, use Encrypt with RSA-OAEP and plaintext sda-sample, then copy the ciphertext into Decrypt using the same algorithm. Expect exactly sda-sample.',
      'Soft-delete the key, switch to Deleted keys, then purge it. Verify it disappears.',
    ],
    verify: [readResultUrl, '# Expected: the response identifies an RSA key named sda-envelope. Encrypt/decrypt is the console exercise.'],
    notes: ['Terraform provisions the key through the local vault data-plane API.'],
  }),
  azureLab({
    slug: 'certificate',
    title: 'Issue a Self-Signed Certificate With a DNS SAN',
    service: 'Azure Key Vault Certificates',
    summary: 'Compare the subject and DNS SAN in a short-lived local certificate.',
    minutes: 25,
    gui: [
      'In Certificates choose Create self-signed certificate. Name it sda-worker-cert, enter subject CN=worker.sda.test and DNS name worker.sda.test, and choose RSA 2048, 3 months and PKCS12.',
      'Inspect the certificate and its version; compare its subject/DNS name and validity metadata.',
      'Soft-delete the certificate, select Deleted certificates, purge it and refresh.',
    ],
    verify: [readResultUrl, '# Expected: the issued certificate policy has subject CN=worker.sda.test, worker.sda.test as a DNS SAN, and validity_months 3.'],
    notes: ['Terraform calls the local vault data-plane API. This lab certificate is separate from the emulator HTTPS certificate; do not install it.'],
  }),
  azureLab({
    slug: 'deployment',
    title: 'Inspect an Incremental ARM Template Deployment',
    service: 'Azure Resource Manager',
    summary: 'Deploy a parameterized identity template and inspect its operation list and output.',
    minutes: 30,
    gui: [
      'After Terraform apply, open Infrastructure as Code and inspect sda-identity-template in sda-deployment-rg.',
      'Check mode Incremental and the operation that creates sda-template-identity. Open Identity and confirm the resulting resource exists.',
      'The stock deployment view is read-only. Destroy with Terraform and refresh both views.',
    ],
    verify: ['# Expected: the ARM template output is sda-template-identity.'],
  }),
]
