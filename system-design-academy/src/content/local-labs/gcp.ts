import type { LocalCloudLab } from './types'

interface Exercise {
  id: string
  title: string
  terraformStatus?: 'supported' | 'unverified'
  services: string[]
  steps: string[]
  expected: string
  verify: string[]
  notes?: string[]
}

const project = 'floci-local'
const region = 'us-central1'
const endpoint = 'http://127.0.0.1:4588'
const v1 = `/v1/projects/${project}`
const regional = `${v1}/locations/${region}`
const compute = `/compute/v1/projects/${project}`
const monitoring = `/v3/projects/${project}/metricDescriptors`
const storage = '/storage/v1/b'
const bq = `/bigquery/v2/projects/${project}/datasets`
const run = `/v2/projects/${project}/locations/${region}`
const curl = "curl -fsS --max-time 30 --noproxy '*'"
// Go's HTTP transport cannot connect to this out-of-range proxy port.
const localTerraform = `env HTTP_PROXY=http://127.0.0.1:65536 HTTPS_PROXY=http://127.0.0.1:65536 NO_PROXY=127.0.0.1,localhost STORAGE_EMULATOR_HOST=${endpoint} PUBSUB_EMULATOR_HOST=127.0.0.1:4588 CHECKPOINT_DISABLE=1 terraform`

function lab({ id, title, terraformStatus, services, steps, expected, verify, notes = [] }: Exercise): LocalCloudLab {
  const folder = id === 'gcp-pubsub-local' ? 'terraform' : id
  return {
    id, title, services, provider: 'gcp', minutes: 20, summary: expected,
    gui: { status: 'partial', steps },
    terraform: {
      status: terraformStatus ?? 'unverified',
      summary: terraformStatus === 'supported'
        ? 'End-to-end tested with the pinned Google Cloud emulator and provider 7.36.0: Terraform apply, Pub/Sub publish, pull, acknowledge and destroy.'
        : `Save main.tf in an empty ${id} folder and run the commands there in Bash or a compatible shell. Init downloads Google provider 7.36.0; subsequent Terraform commands block non-loopback HTTP(S). Clean up the GUI attempt before applying.`,
      files: [{ path: `/labs/local-cloud/gcp/${folder}/main.tf`, label: 'Terraform configuration (main.tf)' }],
      initialize: ['terraform init'],
      apply: [`${localTerraform} plan -out=local.plan && ${localTerraform} apply local.plan`],
      verify: ['(', '  set -euo pipefail', ...verify.map(command => `  ${command}`), ')'],
      destroy: [`${localTerraform} destroy`],
    },
    pulumi: {
      status: 'unverified', summary: 'No Pulumi path is provided.',
      files: [], initialize: [], apply: [], verify: [], destroy: [],
    },
    notes: [
      terraformStatus === 'supported'
        ? 'Terraform and Pub/Sub message delivery were tested locally with the pinned Google Cloud emulator. The GUI path remains partial and unverified. Terraform read-back requires curl and jq.'
        : 'Draft for the pinned Google Cloud emulator and console. The steps were checked against source; end-to-end verification is pending. Terraform read-back requires curl and jq.',
      ...notes,
    ],
  }
}

function get(path: string, filter: string) {
  return `${curl} '${endpoint}${path}' | jq -e '${filter}'`
}

function post(path: string, body: object) {
  return `${curl} -H 'Content-Type: application/json' -d '${JSON.stringify(body)}' '${endpoint}${path}'`
}

function publish(topic: string, messages: { data: string; attributes?: Record<string, string> }[]) {
  return post(`${v1}/topics/${topic}:publish`, { messages })
}

function pull(subscription: string, count = 1) {
  return post(`${v1}/subscriptions/${subscription}:pull`, { maxMessages: count, returnImmediately: true })
}

function ack(subscription: string, variable: string) {
  return `printf '%s\\n' "$${variable}" | jq -ce '{ackIds: [.receivedMessages[].ackId]}' | ${curl} -H 'Content-Type: application/json' --data-binary @- '${endpoint}${v1}/subscriptions/${subscription}:acknowledge'`
}

const pubsubGui = (name: string) => `Open Pub/Sub, select Create topic, and enter ${name} as Topic Name.`
const pubsubCleanup = (name: string) => `Delete topic ${name} and confirm it disappears after refresh.`
const bucketGui = (name: string) => `Open Storage (Google Cloud Storage), select Create bucket, enter ${name} as Bucket Name, then open the new bucket.`
const datasetGui = (name: string) => `In BigQuery, select Create dataset or table, choose Dataset, and enter ${name} as Dataset Name.`
const secretGui = (name: string) => `In Secret Manager, select Create secret and enter ${name} as Secret Name.`
const networkGui = (name: string) => `Open Networking (VPC Networks), select Create, choose VPC network, and enter ${name} as Name.`
const subnetGui = (name: string, net: string, location: string, cidr: string) =>
  `Select Create → Subnetwork. Enter Name ${name}, Network ${net}, Region ${location} and IP range ${cidr}.`

export const gcpPubSubLab = lab({
  id: 'gcp-pubsub-local',
  terraformStatus: 'supported',
  title: 'Publish and receive a Pub/Sub message',
  services: ['Pub/Sub'],
  expected: 'A publisher sends hello to local-topic; local-subscription pulls and acknowledges it.',
  steps: [
    pubsubGui('local-topic'),
    'Open the topic details and confirm the resource path is projects/floci-local/topics/local-topic.',
    'The stock console ends at topic management. After deleting the GUI topic, use Terraform to create the subscription and try publish, pull, and acknowledge.',
    pubsubCleanup('local-topic'),
  ],
  verify: [
    publish('local-topic', [{ data: 'aGVsbG8=' }]),
    `received=$(${pull('local-subscription')})`,
    `printf '%s\\n' "$received" | jq -er '.receivedMessages[0].message.data | @base64d | select(. == "hello")'`,
    ack('local-subscription', 'received'),
  ],
})

export const gcpLabs: LocalCloudLab[] = [
  gcpPubSubLab,
  lab({
    id: 'pubsub-fanout', title: 'Fan out an event to independent consumers', services: ['Pub/Sub'],
    expected: 'Both the invoice and audit subscriptions receive the same message; each acknowledges independently.',
    steps: [
      pubsubGui('sda-fanout'),
      'Find sda-fanout in the topic list and open it. This is the shared producer destination; the provider console does not manage consumer subscriptions.',
      pubsubCleanup('sda-fanout'),
    ],
    verify: [
      publish('sda-fanout', [{ data: 'b3JkZXItMQ==' }]),
      `invoice=$(${pull('sda-fanout-invoice')})`,
      `audit=$(${pull('sda-fanout-audit')})`,
      `jq -en --argjson a "$invoice" --argjson b "$audit" '$a.receivedMessages[0].message.messageId as $id | $id != null and $id == $b.receivedMessages[0].message.messageId'`,
      ack('sda-fanout-invoice', 'invoice'),
      ack('sda-fanout-audit', 'audit'),
    ],
  }),
  lab({
    id: 'pubsub-filter', title: 'Filter an event stream by message attributes', services: ['Pub/Sub'],
    expected: 'Only the paid event reaches the filtered subscription, even though both events were published.',
    steps: [
      pubsubGui('sda-filter'),
      'Inspect the topic and confirm it exists once. In this scenario the consumer owns the filter; the stock console only displays the producer topic.',
      pubsubCleanup('sda-filter'),
    ],
    verify: [
      get(`${v1}/subscriptions/sda-filter-paid`, '.filter == "attributes.kind = \\"paid\\""'),
      publish('sda-filter', [
        { data: 'cGVuZGluZw==', attributes: { kind: 'pending' } },
        { data: 'cGFpZA==', attributes: { kind: 'paid' } },
      ]),
      `received=$(${pull('sda-filter-paid', 10)})`,
      `printf '%s\\n' "$received" | jq -e '[.receivedMessages[].message.attributes.kind] == ["paid"]'`,
      ack('sda-filter-paid', 'received'),
    ],
  }),
  lab({
    id: 'pubsub-topic-iam', title: 'Keep publisher and viewer grants on one topic', services: ['Pub/Sub', 'Cloud IAM'],
    expected: 'Two separately managed bindings share one topic policy: a service account can be granted publisher and a test user viewer.',
    steps: [
      pubsubGui('sda-topic-iam'),
      'Open Identity (Cloud IAM) and choose Create → serviceAccounts. Set Service Account ID to sda-topic-writer and Display Name to Topic writer. Inspect the generated email.',
      'The stock console creates the two resources but does not edit Pub/Sub policies. Use Terraform read-back to see the merged policy.',
      'Delete sda-topic-iam in Cloud Pub/Sub, then delete sda-topic-writer in Cloud IAM.',
    ],
    verify: [
      get(`${v1}/topics/sda-topic-iam:getIamPolicy`, '([.bindings[].role] | sort) == ["roles/pubsub.publisher","roles/pubsub.viewer"]'),
    ],
    notes: ['Reads stored grants; the default emulator auth mode does not demonstrate enforcement.'],
  }),
  lab({
    id: 'storage-download', title: 'Upload and recover an object by key', services: ['Cloud Storage'],
    expected: 'Downloading readme.txt by key returns the original bytes.',
    steps: [
      bucketGui('sda-object-download'),
      'Make a local readme.txt containing object round trip. Use Upload in the bucket, select the file, then download readme.txt from the object list.',
      'Open the download and confirm its text. Delete readme.txt, then delete sda-object-download.',
    ],
    verify: [
      `test "$(${curl} '${endpoint}${storage}/sda-object-download/o/readme.txt?alt=media')" = 'object round trip'`,
      '# Expected: the byte comparison exits successfully.',
    ],
  }),
  lab({
    id: 'storage-prefixes', title: 'Browse a shared bucket by tenant prefixes', services: ['Cloud Storage'],
    expected: 'A delimiter-based object listing returns tenant-a/ and tenant-b/ separately instead of a flat list.',
    steps: [
      bucketGui('sda-object-prefixes'),
      'Use Upload prefix tenant-a/ while uploading a local report.txt, then change Upload prefix to tenant-b/ and upload a different local report.txt.',
      'Open each prefix to verify its report remains distinct. Delete the two report.txt objects, then delete the empty bucket.',
    ],
    verify: [
      get(`${storage}/sda-object-prefixes/o?delimiter=%2F`, '(.prefixes | sort) == ["tenant-a/","tenant-b/"]'),
      get(`${storage}/sda-object-prefixes/o?prefix=tenant-a%2F`, '.items[0].name == "tenant-a/report.txt"'),
    ],
  }),
  lab({
    id: 'storage-promotion', title: 'Promote an artifact with a cross-bucket copy', services: ['Cloud Storage'],
    expected: 'release.txt exists in both staging and release buckets with identical bytes.',
    steps: [
      bucketGui('sda-promotion-release'),
      bucketGui('sda-promotion-staging'),
      'Upload a local release.txt to staging. Select its Copy action, choose sda-promotion-release as the destination bucket and keep release.txt as the destination key.',
      'Download the two copies and compare their text. Delete release.txt from each bucket, then delete both buckets.',
    ],
    verify: [
      `staging=$(${curl} '${endpoint}${storage}/sda-promotion-staging/o/release.txt?alt=media')`,
      `release=$(${curl} '${endpoint}${storage}/sda-promotion-release/o/release.txt?alt=media')`,
      `test "$staging" = 'release candidate' && test "$release" = "$staging"`,
    ],
    notes: ['Terraform reads the staging object content and declares a separate release object; GUI Copy uses the emulator copy API.'],
  }),
  lab({
    id: 'storage-versioning', title: 'Recover the prior generation after an overwrite', services: ['Cloud Storage'],
    expected: 'Two generations exist for config.txt. A generation-qualified download still returns the earlier configuration.',
    steps: [
      bucketGui('sda-object-versions'),
      'Upload config.txt and download the live object to confirm its text. Edit the local file and upload the same key again; the browser shows the replacement.',
      'The GUI does not enable versioning or show old generations. Use Terraform for recovery. Delete the live config.txt and the GUI-created bucket before starting Terraform.',
    ],
    verify: [
      `${curl} -H 'Content-Type: text/plain' --data-binary 'release-2' '${endpoint}/upload/storage/v1/b/sda-object-versions/o?uploadType=media&name=config.txt'`,
      `oldest=$(${curl} '${endpoint}${storage}/sda-object-versions/o?versions=true' | jq -er '.items | select(length == 2) | min_by(.generation | tonumber) | .generation')`,
      `test -n "$oldest" && test "$(${curl} "${endpoint}${storage}/sda-object-versions/o/config.txt?alt=media&generation=$oldest")" = 'release-1'`,
    ],
    notes: ['The Terraform bucket uses force_destroy to remove both generations. Only this lab bucket is affected.'],
  }),
  lab({
    id: 'bigquery-dataset', title: 'Create an analytics dataset boundary', services: ['BigQuery'],
    expected: 'sda_reporting is a standalone dataset in the local project, with a US location.',
    steps: [
      datasetGui('sda_reporting'),
      'Refresh BigQuery, open sda_reporting and confirm Kind is dataset. Inspect its location if displayed.',
      'Delete the empty dataset and refresh the list.',
    ],
    verify: [get(`${bq}/sda_reporting`, '.datasetReference.datasetId == "sda_reporting" and .location == "US"')],
  }),
  lab({
    id: 'bigquery-schema', title: 'Model a typed order record in BigQuery', services: ['BigQuery'],
    expected: 'The orders schema contains string order_id, integer quantity and numeric total.',
    steps: [
      datasetGui('sda_orders'),
      'Select Create dataset or table → Table. Set Dataset to sda_orders, Table Name to orders, and Schema to order_id:STRING,quantity:INTEGER,total:NUMERIC.',
      'Open orders and inspect the schema. Delete the table, then delete sda_orders.',
    ],
    verify: [get(`${bq}/sda_orders/tables/orders`, '[.schema.fields[] | [.name, .type]] == [["order_id","STRING"],["quantity","INTEGER"],["total","NUMERIC"]]')],
  }),
  lab({
    id: 'bigquery-partitioning', title: 'Define a partitioned and clustered events table', services: ['BigQuery'],
    expected: 'The events table is partitioned daily on occurred_at, clustered by tenant, and requires a partition filter.',
    steps: [
      datasetGui('sda_event_layout'),
      'Create a Table in sda_event_layout named events with Schema occurred_at:TIMESTAMP,tenant:STRING,kind:STRING.',
      'Inspect the schema. The creation form does not expose partitioning or clustering; use Terraform to set them and the API read-back to check both settings.',
      'Delete events and then sda_event_layout.',
    ],
    verify: [get(`${bq}/sda_event_layout/tables/events`, '.timePartitioning.type == "DAY" and .timePartitioning.field == "occurred_at" and .clustering.fields == ["tenant"] and .requirePartitionFilter == true')],
  }),
  lab({
    id: 'bigquery-expiration', title: 'Give scratch tables a default expiration', services: ['BigQuery'],
    expected: 'The scratch dataset has a two-hour default and the new table inherits an expiration timestamp.',
    steps: [
      datasetGui('sda_table_ttl'),
      'Create Table scratch in sda_table_ttl with Schema id:STRING. Inspect its dataset and table entries; use Terraform for the TTL settings, which the form does not expose.',
      'Delete scratch, then delete sda_table_ttl.',
    ],
    verify: [
      get(`${bq}/sda_table_ttl`, '(.defaultTableExpirationMs | tonumber) == 7200000'),
      get(`${bq}/sda_table_ttl/tables/scratch`, '((.expirationTime | tonumber) - (.creationTime | tonumber)) == 7200000'),
    ],
  }),
  lab({
    id: 'secret-metadata', title: 'Provision a secret container without a value', services: ['Secret Manager'],
    expected: 'The secret has automatic replication and contains no secret versions.',
    steps: [
      secretGui('sda-config-placeholder'),
      'Inspect sda-config-placeholder and confirm it was created with automatic replication. The form creates a container without secret data.',
      'Delete the placeholder and refresh Secret Manager.',
    ],
    verify: [
      get(`${v1}/secrets/sda-config-placeholder`, '.replication.automatic != null'),
      get(`${v1}/secrets/sda-config-placeholder/versions`, '(.versions // []) == []'),
    ],
  }),
  lab({
    id: 'secret-rotation', title: 'Rotate a secret and compare versioned reads', services: ['Secret Manager'],
    expected: 'Version 1 returns initial-demo while latest resolves to rotated-demo.',
    steps: [
      secretGui('sda-app-rotation'),
      'Inspect the secret’s metadata. The stock console does not add versions or expose payloads, so use Terraform and the local access endpoints to perform rotation.',
      'Delete sda-app-rotation after the metadata exercise.',
    ],
    verify: [
      get(`${v1}/secrets/sda-app-rotation/versions/1:access`, '.payload.data | @base64d | select(. == "initial-demo")'),
      get(`${v1}/secrets/sda-app-rotation/versions/latest:access`, '.payload.data | @base64d | select(. == "rotated-demo")'),
    ],
    notes: ['Only use the fake lab values. Terraform state can contain secret payloads.'],
  }),
  lab({
    id: 'secret-iam', title: 'Grant a workload access to one secret', services: ['Secret Manager', 'Cloud IAM'],
    expected: 'A secret-level accessor binding names sda-secret-reader; a second secret has no such binding.',
    steps: [
      secretGui('sda-scoped-secret'),
      secretGui('sda-ungranted-secret'),
      'Open Identity (Cloud IAM) and select Create → serviceAccounts. Name the account sda-secret-reader and inspect the email.',
      'This UI does not edit secret policies. Delete both empty secrets, then delete the account. Use Terraform to compare the two policies.',
    ],
    verify: [
      get(`${v1}/secrets/sda-scoped-secret:getIamPolicy`, 'any(.bindings[]; .role == "roles/secretmanager.secretAccessor" and (.members | index("serviceAccount:sda-secret-reader@floci-local.iam.gserviceaccount.com") != null))'),
      get(`${v1}/secrets/sda-ungranted-secret:getIamPolicy`, '(.bindings // []) | length == 0'),
    ],
    notes: ['Compares stored policies; it does not test authorization enforcement.'],
  }),
  lab({
    id: 'iam-service-account', title: 'Create a keyless workload identity record', services: ['Cloud IAM'],
    expected: 'The generated service-account email identifies a workload independently of its editable display name.',
    steps: [
      'Open Identity (Cloud IAM) and select Create → serviceAccounts. Set Service Account ID to sda-build-robot and Display Name to Build robot.',
      'Inspect sda-build-robot@floci-local.iam.gserviceaccount.com and confirm the display name is Build robot. No credential key is needed.',
      'Delete this account and refresh the list.',
    ],
    verify: [get(`/v1/projects/${project}/serviceAccounts/sda-build-robot%40${project}.iam.gserviceaccount.com`, '.email == "sda-build-robot@floci-local.iam.gserviceaccount.com" and .displayName == "Build robot"')],
  }),
  lab({
    id: 'iam-custom-role', title: 'Define a read-only Storage custom role', services: ['Cloud IAM'],
    expected: 'A project-scoped GA role groups two read permissions without granting them to a principal.',
    steps: [
      'Open Identity (Cloud IAM) and select Create → roles. Enter Role ID sdaObjectMetadataGui, Title Object metadata reader, and Launch Stage GA.',
      'In Permissions, put storage.buckets.get and storage.objects.get on separate lines. Create the role and inspect the permissions.',
      'Delete sdaObjectMetadataGui. The emulator soft-deletes roles and reserves their IDs; pick a fresh GUI ID if repeating.',
    ],
    verify: [get(`${v1}/roles/sdaObjectMetadataTf`, '.stage == "GA" and (.includedPermissions | sort) == ["storage.buckets.get","storage.objects.get"]')],
    notes: ['Terraform uses sdaObjectMetadataTf to avoid the GUI role’s tombstone. Destroy soft-deletes that role too; change role_id before repeating against the same stack.'],
  }),
  lab({
    id: 'vpc-subnet', title: 'Attach a custom CIDR subnet to a VPC', services: ['VPC Networks'],
    expected: 'One regional subnet joins the custom-mode VPC and uses 10.21.0.0/24.',
    steps: [
      networkGui('sda-custom-net'),
      subnetGui('sda-custom-sub', 'sda-custom-net', region, '10.21.0.0/24'),
      'Open the subnetwork to confirm its network and CIDR. Delete sda-custom-sub before sda-custom-net.',
    ],
    verify: [
      get(`${compute}/global/networks/sda-custom-net`, '.autoCreateSubnetworks == false'),
      get(`${compute}/regions/${region}/subnetworks/sda-custom-sub`, '.ipCidrRange == "10.21.0.0/24" and (.network | endswith("/sda-custom-net"))'),
    ],
  }),
  lab({
    id: 'vpc-regions', title: 'Divide one global VPC into two regional subnets', services: ['VPC Networks'],
    expected: 'One VPC spans us-central1 and us-east1 with disjoint CIDR blocks.',
    steps: [
      networkGui('sda-regional-net'),
      subnetGui('sda-regional-central', 'sda-regional-net', region, '10.22.0.0/24'),
      subnetGui('sda-regional-east', 'sda-regional-net', 'us-east1', '10.22.1.0/24'),
      'Inspect both rows; verify they share a network but have different regions and ranges. Delete both subnetworks before the network.',
    ],
    verify: [
      get(`${compute}/regions/${region}/subnetworks/sda-regional-central`, '.ipCidrRange == "10.22.0.0/24" and (.network | endswith("/sda-regional-net"))'),
      get(`${compute}/regions/us-east1/subnetworks/sda-regional-east`, '.ipCidrRange == "10.22.1.0/24" and (.network | endswith("/sda-regional-net"))'),
    ],
  }),
  lab({
    id: 'vpc-firewall', title: 'Compare ingress sources with egress destinations', services: ['VPC Networks'],
    expected: 'Narrow ingress and egress rules retain distinct directions, ranges and port definitions.',
    steps: [
      networkGui('sda-policy-net'),
      'Create a Firewall rule named sda-policy-in on sda-policy-net. Choose Ingress, IP ranges 10.23.0.0/24, tcp, Ports 443 and Priority 900.',
      'Create another rule named sda-policy-out on the same network. Choose Egress, IP ranges 10.24.0.0/24, udp, Ports 53 and Priority 800.',
      'Inspect both rules and confirm ingress stores sources while egress stores destinations. Delete both rules, then the network.',
    ],
    verify: [
      get(`${compute}/global/firewalls/sda-policy-in`, '.direction == "INGRESS" and .sourceRanges == ["10.23.0.0/24"] and .allowed[0].ports == ["443"] and .priority == 900'),
      get(`${compute}/global/firewalls/sda-policy-out`, '.direction == "EGRESS" and .destinationRanges == ["10.24.0.0/24"] and .allowed[0].ports == ["53"] and .priority == 800'),
    ],
    notes: ['Compute mock mode records policy without forwarding packets.'],
  }),
  lab({
    id: 'compute-lifecycle', title: 'Stop and start a mock Compute Engine instance', services: ['Compute Engine', 'VPC Networks'],
    expected: 'A small zonal instance transitions RUNNING → TERMINATED → RUNNING on its dedicated subnet.',
    steps: [
      networkGui('sda-vm-net'),
      subnetGui('sda-vm-sub', 'sda-vm-net', region, '10.25.0.0/24'),
      'Open Compute (Google Compute Engine) and select Create instance. Use sda-mock-vm, us-central1-a, e2-standard-2, VPC Network sda-vm-net, Subnetwork sda-vm-sub and 10 GB.',
      'Open the instance. Use Stop, refresh until TERMINATED, then use Start and refresh until RUNNING.',
      'Delete the instance before deleting its subnet and VPC.',
    ],
    verify: [
      get(`${compute}/zones/${region}-a/instances/sda-mock-vm`, '.status == "RUNNING"'),
      `vm='${endpoint}${compute}/zones/${region}-a/instances/sda-mock-vm'`,
      `wait_for_state() {
    for attempt in {1..20}; do
      if ${curl} "$vm" | jq -e --arg state "$1" '.status == $state' >/dev/null; then
        printf '%s\\n' "$1"
        return 0
      fi
      sleep 1
    done
    return 1
  }`,
      post(`${compute}/zones/${region}-a/instances/sda-mock-vm/stop`, {}),
      'wait_for_state TERMINATED',
      post(`${compute}/zones/${region}-a/instances/sda-mock-vm/start`, {}),
      'wait_for_state RUNNING',
    ],
    notes: ['Default Compute mock mode changes control-plane state and does not run guest software.'],
  }),
  lab({
    id: 'storage-cache', title: 'Set different cache policies for a manifest and asset', services: ['Cloud Storage'],
    expected: 'The manifest is revalidated, while a versioned asset can be cached for a year.',
    steps: [
      bucketGui('sda-asset-cache'),
      'Upload two local files named manifest.json and bundle-v1.js. Inspect the object list to verify the names are separate.',
      'Use Terraform to set per-object Cache-Control; the stock upload form does not expose it. Delete both GUI objects, then delete the bucket.',
    ],
    verify: [
      get(`${storage}/sda-asset-cache/o/manifest.json`, '.cacheControl == "no-cache"'),
      get(`${storage}/sda-asset-cache/o/bundle-v1.js`, '.cacheControl == "public, max-age=31536000, immutable"'),
    ],
  }),
  lab({
    id: 'monitoring-gauge', title: 'Define a queue depth gauge', services: ['Cloud Monitoring'],
    expected: 'The queue depth metric is an INT64 GAUGE measured in items.',
    steps: [
      'In Cloud Monitoring, select Create metric descriptor. Enter custom.googleapis.com/sda/queue_depth, Metric kind GAUGE, Value type INT64, and Unit 1.',
      'Search for queue_depth and open the descriptor. Verify its kind and value type; the console does not produce samples.',
      'Delete the custom descriptor and refresh.',
    ],
    verify: [get(`${monitoring}/custom.googleapis.com/sda/queue_depth`, '.metricKind == "GAUGE" and .valueType == "INT64" and .unit == "1"')],
  }),
  lab({
    id: 'monitoring-dimensions', title: 'Model a request counter with a route dimension', services: ['Cloud Monitoring'],
    expected: 'One cumulative counter descriptor defines a route label for separating request streams.',
    steps: [
      'In Cloud Monitoring, create custom.googleapis.com/sda/requests with Metric kind CUMULATIVE, Value type INT64 and Unit 1.',
      'Inspect the descriptor to compare it with a gauge. The form does not add label descriptors; use Terraform to define route.',
      'Delete the descriptor before applying Terraform.',
    ],
    verify: [get(`${monitoring}/custom.googleapis.com/sda/requests`, '.metricKind == "CUMULATIVE" and any(.labels[]; .key == "route" and (.valueType // "STRING") == "STRING")')],
  }),
  lab({
    id: 'scheduler-http', title: 'Configure and trigger a local health check', services: ['Cloud Scheduler'],
    expected: 'A daily UTC schedule targets the emulator health endpoint and a manual run records an attempt.',
    steps: [
      'In Cloud Scheduler, select Create job. Set Job Name sda-health-check, Schedule (Cron) 0 9 * * *, Time Zone UTC, Target HTTP URI http://127.0.0.1:4588/_floci-gcp/health and HTTP Method GET.',
      'Open the job and verify its schedule and target. The GUI manages metadata only; use the Terraform read-back to trigger a run.',
      'Delete sda-health-check from the job list.',
    ],
    verify: [
      get(`${regional}/jobs/sda-health-check`, '.schedule == "0 9 * * *" and .timeZone == "UTC" and .httpTarget.httpMethod == "GET"'),
      post(`${regional}/jobs/sda-health-check:run`, {}),
      get(`${regional}/jobs/sda-health-check`, '.lastAttemptTime != null and (.status.code // 0) == 0'),
    ],
  }),
  lab({
    id: 'scheduler-pubsub', title: 'Deliver a scheduled tick to a Pub/Sub consumer', services: ['Cloud Scheduler', 'Pub/Sub'],
    expected: 'Running the job sends tick into a local pull subscription without calling an HTTP target.',
    steps: [
      pubsubGui('sda-schedule-tick'),
      'Inspect the topic path. The Scheduler create form only accepts HTTP targets and the Pub/Sub console does not manage subscriptions. Use Terraform to wire the job to this topic.',
      pubsubCleanup('sda-schedule-tick'),
    ],
    verify: [
      post(`${regional}/jobs/sda-publish-tick:run`, {}),
      `received=$(${pull('sda-schedule-tick-reader')})`,
      `printf '%s\\n' "$received" | jq -er '.receivedMessages[0].message.data | @base64d | select(. == "tick")'`,
      ack('sda-schedule-tick-reader', 'received'),
    ],
  }),
  lab({
    id: 'eventarc-filter', title: 'Register a filtered Eventarc trigger', services: ['Eventarc', 'Pub/Sub'],
    expected: 'A Pub/Sub event trigger stores its source topic match and local HTTP destination.',
    steps: [
      pubsubGui('sda-route-source'),
      'In Eventarc, select Create trigger. Enter sda-route-trigger, select Pub/Sub message published, and put topic=sda-route-source on its own line in Extra Filters.',
      'Choose HTTP endpoint and enter http://127.0.0.1:4588/_floci-gcp/health. Inspect the trigger and confirm the event type, filter and local destination. Do not publish to the health endpoint.',
      'Delete the trigger first, then the source topic.',
    ],
    verify: [
      get(`${regional}/triggers/sda-route-trigger`, 'any(.eventFilters[]; .attribute == "type" and .value == "google.cloud.pubsub.topic.v1.messagePublished") and any(.eventFilters[]; .attribute == "topic" and .value == "sda-route-source") and .transport.pubsub.topic == "projects/floci-local/topics/sda-route-source" and .destination.httpEndpoint.uri == "http://127.0.0.1:4588/_floci-gcp/health"'),
    ],
    notes: ['This is a routing metadata exercise: the local health endpoint does not consume CloudEvents. The plan declares the transport topic explicitly.'],
  }),
  lab({
    id: 'cloud-run-revision', title: 'Inspect a Cloud Run service and its first revision', services: ['Cloud Run'],
    expected: 'The mock service records the container definition and a latest ready revision without pulling the image.',
    steps: [
      'Start the GCP stack with FLOCI_GCP_SERVICES_CLOUDRUN_MOCK=true in the gcp service environment.',
      'In Cloud Run, select Deploy service. Use Service Name sda-web-revision, Container Image nginx:latest and Container Port 80.',
      'Inspect the service details for the image and ready state. Verify the revision with the Terraform read-back; no endpoint invocation is needed.',
      'Delete sda-web-revision and refresh.',
    ],
    verify: [
      get(`${run}/services/sda-web-revision`, '.template.containers[0].image == "nginx:latest" and (.latestReadyRevision | length > 0)'),
      get(`${run}/services/sda-web-revision/revisions`, '(.revisions | length) == 1'),
    ],
    notes: ['Requires Cloud Run mock mode on the emulator. If the shared Compose file does not set it, add the environment entry to your local Compose copy and recreate the GCP service before running this lab.'],
  }),
  lab({
    id: 'cloud-sql-catalog', title: 'Register a Postgres instance and application database', services: ['Cloud SQL'],
    expected: 'The mock Postgres 16 instance contains an application database called appdb.',
    steps: [
      'Start the GCP stack with FLOCI_GCP_SERVICES_CLOUDSQL_MOCK=true in the gcp service environment.',
      'Open Database (Cloud SQL) and select Create instance. Use Instance Name sda-postgres-catalog, Database Version PostgreSQL 16, Region us-central1 and Machine Tier db-custom-1-3840.',
      'Inspect the instance and confirm its engine and location. The stock console does not create logical databases; use Terraform for appdb.',
      'Delete the GUI instance before running Terraform.',
    ],
    verify: [
      get(`/sql/v1beta4/projects/${project}/instances/sda-postgres-catalog`, '.databaseVersion == "POSTGRES_16" and .region == "us-central1"'),
      get(`/sql/v1beta4/projects/${project}/instances/sda-postgres-catalog/databases/appdb`, '.name == "appdb"'),
    ],
    notes: ['Requires Cloud SQL mock mode. If Compose does not set it, add the entry to your local Compose copy and recreate the GCP service. This mode stores metadata; no database connection is available.'],
  }),
  lab({
    id: 'cloud-functions-metadata', title: 'Register a second-generation function definition', services: ['Cloud Functions'],
    expected: 'The registered function records Node.js 20 and helloWorld as its entry point.',
    steps: [
      'Open Serverless (Cloud Functions) and select the create action. Enter Function Name sda-hello-function, Runtime Node.js 20 and Entry Point helloWorld. Leave Inline Code blank.',
      'Open the listed function to verify its runtime and entry point. No function code runs in this emulator.',
      'Delete sda-hello-function and refresh the list.',
    ],
    verify: [get(`${run}/functions/sda-hello-function`, '.buildConfig.runtime == "nodejs20" and .buildConfig.entryPoint == "helloWorld" and .environment == "GEN_2"')],
  }),
]
