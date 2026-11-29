import type { Problem } from './types'
import { COMPONENT_MAP } from './components'

const n = (id: string, type: string, col: number, row = 0) => ({ id, type, x: 40 + col * 220, y: 200 + row * 140 })
const e = (...pairs: [string, string][]): [string, string][] => pairs

const PLAYABLE_CLOUD: Problem[] = [
  {
    id: 'CLD0001', buildId: 'CLD0001', fixId: 'FTC0001',
    slug: 'design-multi-az-k8s-platform',
    title: 'Design a Multi-AZ Kubernetes Platform',
    track: 'cloud', section: 'Kubernetes Cluster Architecture', level: 'medium', minutes: 25,
    concepts: ['multi-AZ', 'autoscaling', 'ingress'],
    playable: true,
    statement: 'Design a production multi-AZ Kubernetes platform with ingress load balancing, autoscaling, service mesh mTLS, and observability.',
    hint: 'Use Kubernetes, an ingress controller, a service mesh, event-driven scaling, and metrics to protect multi-AZ workloads.',
    requirements: [
      { id: 'r1', text: 'Kubernetes cluster for multi-AZ workloads', check: { type: 'hasComponent', component: 'k8s' }, points: 25 },
      { id: 'r2', text: 'Ingress controller distributes cluster traffic', check: { type: 'hasComponent', component: 'nginx' }, points: 25 },
      { id: 'r3', text: 'Service mesh enforces pod mTLS', check: { type: 'hasComponent', component: 'istio' }, points: 25 },
      { id: 'r4', text: 'Metrics drive workload scaling', check: { type: 'hasComponent', component: 'prometheus' }, points: 25 },
    ],
    solution: { nodes: [n('c','web-client',0), n('ing','nginx',1), n('mesh','istio',2), n('cluster','k8s',3), n('metrics','prometheus',4), n('scale','keda',3,1)], edges: e(['c','ing'],['ing','mesh'],['mesh','cluster'],['cluster','metrics'],['metrics','scale']), explain: 'An ingress controller routes traffic to Kubernetes workloads through Istio mTLS. Prometheus metrics feed KEDA so replica scaling responds to load while pods span availability zones.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0002', buildId: 'CLD0002', fixId: 'FTC0002',
    slug: 'design-terraform-state-pipeline',
    title: 'Design a Remote Terraform State & Drift Pipeline',
    track: 'cloud', section: 'Infrastructure as Code & Terraform', level: 'medium', minutes: 25,
    concepts: ['remote state', 'state locking', 'drift detection'],
    playable: true,
    statement: 'Design an enterprise Terraform delivery pipeline with encrypted remote state, DynamoDB-style locking, policy checks, and scheduled drift monitoring.',
    hint: 'Run Terraform through CI, store remote state in versioned object storage, and enforce policy before apply.',
    requirements: [
      { id: 'r1', text: 'Terraform plans and manages versioned infrastructure', check: { type: 'hasComponent', component: 'terraform' }, points: 40 },
      { id: 'r2', text: 'Object storage for encrypted state snapshots', check: { type: 'hasComponent', component: 'object-storage' }, points: 30 },
      { id: 'r3', text: 'Policy-as-code checks run before apply', check: { type: 'hasComponent', component: 'opa' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('repo','github',1), n('ci','github-actions',2), n('policy','opa',3), n('tf','terraform',4), n('state','object-storage',5)], edges: e(['c','repo'],['repo','ci'],['ci','policy'],['policy','tf'],['tf','state']), explain: 'Pull requests trigger CI policy checks; approved plans acquire Terraform state locking and store encrypted, versioned state remotely. State storage is separate from the application data plane.' },
    broken: { nodes: [n('c','web-client',0), n('tf','terraform-state',1)], edges: e(['c','tf']) },
  },
  {
    id: 'CLD0003', buildId: 'CLD0003', fixId: 'FTC0003',
    slug: 'design-gitops-canary-platform',
    title: 'Design a Pull-Based GitOps Canary Platform',
    track: 'cloud', section: 'GitOps & CI/CD Pipelines', level: 'medium', minutes: 25,
    concepts: ['GitOps', 'canary rollout', 'auto-rollback'],
    playable: true,
    statement: 'Design a pull-based GitOps deployment pipeline using ArgoCD/Flux that shifts canary traffic progressively and rolls back automatically on SLO burn.',
    hint: 'Use gitops-controller, traffic-router, app-server, and slo-monitor.',
    requirements: [
      { id: 'r1', text: 'Argo CD reconciles desired cluster state', check: { type: 'hasComponent', component: 'argocd' }, points: 35 },
      { id: 'r2', text: 'Istio provides progressive traffic control', check: { type: 'hasComponent', component: 'istio' }, points: 35 },
      { id: 'r3', text: 'Prometheus supplies release health metrics', check: { type: 'hasComponent', component: 'prometheus' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('ing','nginx',1), n('app','k8s',2), n('git','argocd',2,1), n('metrics','prometheus',3), n('mesh','istio',4)], edges: e(['c','ing'],['ing','mesh'],['mesh','app'],['git','app'],['app','metrics']), explain: 'Argo CD reconciles Git-declared manifests into Kubernetes. Istio gradually shifts canary traffic and Prometheus metrics supply the release health signal used to halt or roll back a bad rollout.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0004', buildId: 'CLD0004', fixId: 'FTC0004',
    slug: 'design-slo-burn-alerting',
    title: 'Design an SLO Error-Budget & Burn-Rate System',
    track: 'cloud', section: 'SLOs, SRE & Error Budgets', level: 'medium', minutes: 25,
    concepts: ['SLI/SLO', 'burn rate', 'error budget'],
    playable: true,
    statement: 'Design an observability & SRE alerting pipeline that computes 28-day rolling SLOs and triggers multi-window burn-rate alerts.',
    hint: 'Connect telemetry-collector -> metrics-store -> slo-monitor -> notification-service.',
    requirements: [
      { id: 'r1', text: 'OpenTelemetry instruments request SLIs', check: { type: 'hasComponent', component: 'opentelemetry' }, points: 30 },
      { id: 'r2', text: 'Prometheus evaluates rolling windows', check: { type: 'hasComponent', component: 'prometheus' }, points: 35 },
      { id: 'r3', text: 'PagerDuty receives actionable burn-rate alerts', check: { type: 'hasComponent', component: 'pagerduty' }, points: 35 },
    ],
    solution: { nodes: [n('c','web-client',0), n('otel','opentelemetry',1), n('prom','prometheus',2), n('graf','grafana',3), n('pd','pagerduty',4)], edges: e(['c','otel'],['otel','prom'],['prom','graf'],['prom','pd']), explain: 'OpenTelemetry instruments request SLIs; Prometheus evaluates short and long burn windows against the rolling SLO, Grafana visualizes the budget, and PagerDuty receives actionable alerts.' },
    broken: { nodes: [n('c','web-client',0), n('ms','metrics-store',1)], edges: e(['c','ms']) },
  },
  {
    id: 'CLD0005', buildId: 'CLD0005', fixId: 'FTC0005',
    slug: 'design-multi-region-dr-failover',
    title: 'Design a Multi-Region Warm-Standby DR Platform',
    track: 'cloud', section: 'Multi-Region & Disaster Recovery', level: 'hard', minutes: 35,
    concepts: ['RTO/RPO', 'DNS failover', 'warm standby'],
    playable: true,
    statement: 'Design a multi-region warm-standby DR architecture with global DNS routing, automated failover controller, and replicated database.',
    hint: 'Combine dns, dr-failover, load-balancer, app-server, and postgres + read-replica.',
    requirements: [
      { id: 'r1', text: 'DR failover orchestrator', check: { type: 'hasComponent', component: 'dr-failover' }, points: 35 },
      { id: 'r2', text: 'Global DNS traffic manager', check: { type: 'hasComponent', component: 'dns' }, points: 25 },
      { id: 'r3', text: 'Primary & replica database', check: { type: 'hasComponent', component: 'read-replica' }, points: 25 },
      { id: 'r4', text: 'SLO monitor for health checks', check: { type: 'hasComponent', component: 'slo-monitor' }, points: 15 },
    ],
    solution: { nodes: [n('c','web-client',0), n('dns','dns',1), n('dr','dr-failover',2), n('app','app-server',3), n('db','postgres',4), n('rep','read-replica',5), n('health','slo-monitor',3,1)], edges: e(['c','dns'],['dns','dr'],['dr','app'],['app','db'],['db','rep'],['app','health'],['health','dr']), explain: 'Global DNS directs users to the active region. Health checks gate failover; the standby application and database replica are promoted only after the old primary is fenced to avoid split brain. Define RTO/RPO from the replication lag and failover process.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1), n('db','postgres',2)], edges: e(['c','app'],['app','db']) },
  },
  {
    id: 'CLD0006', buildId: 'CLD0006', fixId: 'FTC0006',
    slug: 'design-aws-landing-zone',
    title: 'Design an AWS Control Tower Landing Zone',
    track: 'cloud', section: 'AWS Migration & Control Tower Landing Zone', level: 'hard', minutes: 35,
    concepts: ['Control Tower', 'SCPs', 'multi-account'],
    playable: true,
    statement: 'Design an AWS enterprise Landing Zone with Control Tower account vending, Organization SCP guardrails, centralised audit logs, and Transit Gateway egress.',
    hint: 'Use control-tower, org-scp, audit-log, and egress-proxy.',
    requirements: [
      { id: 'r1', text: 'Control Tower establishes governed accounts', check: { type: 'hasComponent', component: 'aws-control-tower' }, points: 35 },
      { id: 'r2', text: 'IAM constrains workload access', check: { type: 'hasComponent', component: 'aws-iam' }, points: 35 },
      { id: 'r3', text: 'CloudTrail records management events', check: { type: 'hasComponent', component: 'aws-cloudtrail' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('ct','aws-control-tower',1), n('iam','aws-iam',2), n('vpc','aws-vpc',3), n('log','aws-cloudtrail',4), n('eg','aws-transit-gateway',3,1)], edges: e(['c','ct'],['ct','iam'],['iam','vpc'],['vpc','log'],['ct','eg']), explain: 'Control Tower establishes governed accounts. SCP guardrails and least-privilege IAM constrain workloads, CloudTrail ships management events to the audit account, and Transit Gateway centralizes approved network paths.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0007', buildId: 'CLD0007', fixId: 'FTC0007',
    slug: 'design-aws-7r-migration',
    title: 'Design an AWS 7Rs Workload Migration Architecture',
    track: 'cloud', section: 'AWS Migration & Control Tower Landing Zone', level: 'hard', minutes: 35,
    concepts: ['AWS MGN', 'AWS DMS', 'cutover'],
    playable: true,
    statement: 'Design an AWS migration wave transferring on-prem VMs and relational databases into a private VPC with dual-write CDC replication and cutover routing.',
    hint: 'Use traffic-router, app-server, postgres, and read-replica/queue for CDC.',
    requirements: [
      { id: 'r1', text: 'Pipeline controls the migration wave', check: { type: 'hasComponent', component: 'aws-codepipeline' }, points: 20 },
      { id: 'r2', text: 'EC2 hosts the migrated application', check: { type: 'hasComponent', component: 'aws-ec2' }, points: 20 },
      { id: 'r3', text: 'RDS is the target database', check: { type: 'hasComponent', component: 'aws-rds' }, points: 20 },
      { id: 'r4', text: 'Route 53 shifts traffic after validation', check: { type: 'hasComponent', component: 'aws-route53' }, points: 20 },
      { id: 'r5', text: 'CloudWatch captures migration health', check: { type: 'hasComponent', component: 'aws-cloudwatch' }, points: 20 },
    ],
    solution: { nodes: [n('c','web-client',0), n('pipe','aws-codepipeline',1), n('compute','aws-ec2',2), n('db','aws-rds',3), n('dns','aws-route53',4), n('log','aws-cloudwatch',3,1)], edges: e(['c','pipe'],['pipe','compute'],['compute','db'],['db','dns'],['compute','log']), explain: 'A migration wave replicates source data into RDS, validates lag and application behavior, then shifts Route 53 traffic only after cutover checks pass. CloudWatch retains migration and application health signals; keep rollback available until writes are verified.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0008', buildId: 'CLD0008', fixId: 'FTC0008',
    slug: 'design-azure-caf-landing-zone',
    title: 'Design an Azure CAF Hub-Spoke Landing Zone',
    track: 'cloud', section: 'Azure CAF Migration & Landing Zone', level: 'hard', minutes: 35,
    concepts: ['Management Groups', 'Azure Policy', 'Hub-Spoke'],
    playable: true,
    statement: 'Design an Azure Cloud Adoption Framework (CAF) landing zone with Management Group policies, Hub firewall/egress, and isolated workload spokes.',
    hint: 'Include control-tower, org-scp (Azure Policy), egress-proxy (Azure Firewall), and app-server.',
    requirements: [
      { id: 'r1', text: 'Azure Policy governs the landing zone', check: { type: 'hasComponent', component: 'az-policy' }, points: 25 },
      { id: 'r2', text: 'Hub VNet provides network boundaries', check: { type: 'hasComponent', component: 'az-vnet' }, points: 25 },
      { id: 'r3', text: 'Azure Firewall controls egress', check: { type: 'hasComponent', component: 'az-firewall' }, points: 25 },
      { id: 'r4', text: 'AKS hosts private workload compute', check: { type: 'hasComponent', component: 'az-aks' }, points: 25 },
    ],
    solution: { nodes: [n('c','web-client',0), n('policy','az-policy',1), n('hub','az-vnet',2), n('fw','az-firewall',3), n('aks','az-aks',4)], edges: e(['c','policy'],['policy','hub'],['hub','fw'],['fw','aks']), explain: 'Management-group policy guards subscription configuration. The hub VNet centralizes firewall egress, while isolated workload spokes attach to the hub and host AKS without exposing private workloads directly.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0009', buildId: 'CLD0009', fixId: 'FTC0009',
    slug: 'design-azure-migration-wave',
    title: 'Design an Azure Migrate & Private Link Cutover',
    track: 'cloud', section: 'Azure CAF Migration & Landing Zone', level: 'medium', minutes: 30,
    concepts: ['Azure Migrate', 'Private Link', 'Entra ID'],
    playable: true,
    statement: 'Design an Azure migration architecture moving an enterprise web app onto AKS/App Service with Private Endpoints to Azure SQL and Entra ID auth.',
    hint: 'Combine api-gateway, auth-service, app-server, and postgres.',
    requirements: [
      { id: 'r1', text: 'API Management protects application ingress', check: { type: 'hasComponent', component: 'az-apim' }, points: 30 },
      { id: 'r2', text: 'Managed identity authenticates workloads', check: { type: 'hasComponent', component: 'az-managed-identity' }, points: 30 },
      { id: 'r3', text: 'Azure SQL is reached through Private Link', check: { type: 'hasComponent', component: 'az-sql' }, points: 40 },
    ],
    solution: { nodes: [n('c','web-client',0), n('fd','az-front-door',1), n('gw','az-apim',2), n('auth','az-managed-identity',3), n('app','az-aks',4), n('db','az-sql',5), n('net','az-private-link',4,1)], edges: e(['c','fd'],['fd','gw'],['gw','auth'],['auth','app'],['app','net'],['net','db']), explain: 'Front Door terminates global edge traffic and forwards to API Management. AKS workloads authenticate with managed identities and reach Azure SQL through Private Link on a private VNet; no public database endpoint is required.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0010', buildId: 'CLD0010', fixId: 'FTC0010',
    slug: 'design-gcp-landing-zone',
    title: 'Design a GCP Shared VPC & Org Policy Landing Zone',
    track: 'cloud', section: 'GCP Migration & Enterprise Landing Zone', level: 'hard', minutes: 35,
    concepts: ['Shared VPC', 'Org Policies', 'VPC-SC'],
    playable: true,
    statement: 'Design a GCP enterprise landing zone with Organization folders, Shared VPC host/service projects, Org Policy constraints, and VPC Service Controls.',
    hint: 'Use control-tower, org-scp, egress-proxy, and audit-log.',
    requirements: [
      { id: 'r1', text: 'IAM constrains project identities', check: { type: 'hasComponent', component: 'gcp-iam' }, points: 25 },
      { id: 'r2', text: 'Shared VPC isolates network ownership', check: { type: 'hasComponent', component: 'gcp-vpc' }, points: 25 },
      { id: 'r3', text: 'Security Command Center detects posture findings', check: { type: 'hasComponent', component: 'gcp-scc' }, points: 25 },
      { id: 'r4', text: 'Cloud Logging exports audit events', check: { type: 'hasComponent', component: 'gcp-logging' }, points: 25 },
    ],
    solution: { nodes: [n('c','web-client',0), n('iam','gcp-iam',1), n('vpc','gcp-vpc',2), n('scc','gcp-scc',3), n('log','gcp-logging',4), n('app','gcp-gke',3,1)], edges: e(['c','iam'],['iam','vpc'],['vpc','app'],['app','log'],['vpc','scc']), explain: 'Organization policies govern projects and Shared VPC attachments. IAM limits principals, Security Command Center surfaces posture findings, and Cloud Logging exports the audit trail to a separately controlled project.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
  {
    id: 'CLD0011', buildId: 'CLD0011', fixId: 'FTC0011',
    slug: 'design-gcp-global-gke',
    title: 'Design a Global GCP Anycast GKE & Spanner Architecture',
    track: 'cloud', section: 'Google Cloud Architecture Framework', level: 'hard', minutes: 35,
    concepts: ['Anycast LB', 'Global VPC', 'GKE'],
    playable: true,
    statement: 'Design a globally distributed GCP workload using Global Anycast HTTP(S) Load Balancing, multi-region GKE compute, and globally replicated storage.',
    hint: 'Use dns, load-balancer, redundant app-server, and postgres + read-replica.',
    requirements: [
      { id: 'r1', text: 'Global Cloud Load Balancing routes requests', check: { type: 'hasComponent', component: 'gcp-cloud-load-balancing' }, points: 30 },
      { id: 'r2', text: 'GKE hosts regional workloads', check: { type: 'hasComponent', component: 'gcp-gke' }, points: 35 },
      { id: 'r3', text: 'Spanner provides a global database', check: { type: 'hasComponent', component: 'gcp-spanner' }, points: 35 },
    ],
    solution: { nodes: [n('c','web-client',0), n('dns','gcp-cloud-dns',1), n('lb','gcp-cloud-load-balancing',2), n('gke','gcp-gke',3), n('db','gcp-spanner',4), n('metrics','gcp-monitoring',3,1)], edges: e(['c','dns'],['dns','lb'],['lb','gke'],['gke','db'],['gke','metrics']), explain: 'Cloud DNS resolves the global service and the global load balancer selects a healthy GKE region. Spanner provides synchronous multi-region consistency; Cloud Monitoring alerts on regional health and latency.' },
    broken: { nodes: [n('c','web-client',0), n('gke1','app-server',1), n('db','postgres',2)], edges: e(['c','gke1'],['gke1','db']) },
  },
  {
    id: 'CLD0012', buildId: 'CLD0012', fixId: 'FTC0012',
    slug: 'design-zero-trust-platform',
    title: 'Design a Cloud Zero-Trust Workload Platform',
    track: 'security', section: 'Cloud & Platform Security', level: 'hard', minutes: 30,
    concepts: ['OIDC federation', 'OPA policy', 'egress control'],
    playable: true,
    statement: 'Design a zero-trust platform enforcing OIDC workload identity, admission policy guardrails, egress proxy filtering, and immutable audit logs.',
    hint: 'Connect auth-service, guardrail-filter, app-server, egress-proxy, and audit-log.',
    requirements: [
      { id: 'r1', text: 'Federated IAM provides workload identity', check: { type: 'hasComponent', component: 'gcp-iam' }, points: 25 },
      { id: 'r2', text: 'OPA enforces admission policy', check: { type: 'hasComponent', component: 'opa' }, points: 25 },
      { id: 'r3', text: 'Cilium controls workload networking', check: { type: 'hasComponent', component: 'cilium' }, points: 25 },
      { id: 'r4', text: 'Cloud Logging retains audit events', check: { type: 'hasComponent', component: 'gcp-logging' }, points: 25 },
    ],
    solution: { nodes: [n('c','web-client',0), n('iam','gcp-iam',1), n('policy','opa',2), n('app','k8s',3), n('net','cilium',4), n('vault','vault',3,1), n('audit','gcp-logging',5)], edges: e(['c','iam'],['iam','policy'],['policy','app'],['app','net'],['app','audit'],['app','vault']), explain: 'Federated workload identity removes long-lived cloud keys, OPA gates admission, and Cilium applies network policy. Vault manages secrets and Cloud Logging records policy and access events for audit.' },
    broken: { nodes: [n('c','web-client',0), n('app','app-server',1)], edges: e(['c','app']) },
  },
]

type CloudCatalogEntry = {
  title: string
  section: string
  level: 'easy' | 'medium' | 'hard'
  statement: string
  explanation: string
  services: string[]
  edges: [number, number][]
}

const CATALOG_CLOUD: CloudCatalogEntry[] = [
  { title: 'Design an EKS/GKE/AKS Pod Disruption Strategy', section: 'Kubernetes Cluster Architecture', level: 'medium', statement: 'Keep a Kubernetes service available during node drains, zone loss, and rolling upgrades without violating its availability target.', explanation: 'Use disruption budgets and topology spread so voluntary maintenance preserves a quorum across zones. Scale on workload demand, retain cluster backups, and alert on unavailable replicas.', services: ['nginx', 'istio', 'k8s', 'prometheus', 'keda', 'velero'], edges: [[0,1],[1,2],[2,3],[3,4],[2,5]] },
  { title: 'Design a KEDA Queue-Driven Autoscaler', section: 'Kubernetes Cluster Architecture', level: 'medium', statement: 'Scale queue consumers from zero as backlog arrives, and scale them back down after work drains without dropping messages.', explanation: 'A durable queue buffers bursts; KEDA reads queue depth and adjusts Kubernetes worker replicas. Prometheus exposes backlog and processing latency so scaling and alert thresholds can be tuned.', services: ['queue', 'keda', 'k8s', 'prometheus'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a Multi-Tenant Namespace Isolation Policy', section: 'Kubernetes Cluster Architecture', level: 'hard', statement: 'Host untrusted workloads for multiple teams while enforcing tenant quotas, admission policy, and network isolation.', explanation: 'Kyverno validates namespace policy at admission, Kubernetes applies namespace quotas, and Cilium plus Istio restricts east-west traffic and service identity between tenants.', services: ['kyverno', 'k8s', 'cilium', 'istio'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design a Terraform Module Registry & Versioning Flow', section: 'Infrastructure as Code & Terraform', level: 'easy', statement: 'Publish reviewed, versioned Terraform modules and prevent consumers from silently adopting breaking module changes.', explanation: 'GitHub pull requests run Terraform checks; immutable releases publish module versions and documentation to a registry backed by object storage. Consumers pin approved versions and upgrade through reviewed changes.', services: ['github', 'github-actions', 'terraform', 'object-storage'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a Cross-Account IaC CI/CD Runner', section: 'Infrastructure as Code & Terraform', level: 'hard', statement: 'Run Terraform plans and applies across isolated AWS accounts without distributing long-lived cloud credentials to CI workers.', explanation: 'GitHub Actions obtains short-lived credentials through federated IAM roles, validates and plans changes, then assumes narrowly scoped target-account roles for approved applies. Remote state remains encrypted and locked.', services: ['github-actions', 'aws-iam', 'terraform', 'aws-s3'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a Signed Container Supply Chain (Cosign/SLSA)', section: 'GitOps & CI/CD Pipelines', level: 'hard', statement: 'Build, scan, sign, and verify container artifacts so production only deploys images with traceable provenance.', explanation: 'CI builds an immutable image, scans it before publication, signs the image and provenance, and pushes it to Harbor. Admission policy verifies the trusted signature before Kubernetes runs the workload.', services: ['github-actions', 'trivy', 'sigstore', 'harbor', 'k8s'], edges: [[0,1],[1,2],[2,3],[3,4]] },
  { title: 'Design an Ephemeral PR Preview Environment Platform', section: 'GitOps & CI/CD Pipelines', level: 'medium', statement: 'Create an isolated preview for each pull request and reliably remove its cluster resources when the PR closes.', explanation: 'CI builds an immutable image and submits a short-lived environment declaration. Argo CD reconciles it into Kubernetes; ingress exposes the preview and an automated TTL/close event tears down the namespace.', services: ['github-actions', 'argocd', 'k8s', 'nginx'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a Multi-Cluster ArgoCD Hub', section: 'GitOps & CI/CD Pipelines', level: 'hard', statement: 'Deploy centrally governed services to multiple Kubernetes clusters while keeping credentials and failure domains isolated.', explanation: 'Argo CD reconciles cluster-specific manifests from Git using least-privilege cluster credentials. Prometheus and Grafana report sync health and rollout status without making the control plane a runtime traffic dependency.', services: ['argocd', 'k8s', 'prometheus', 'grafana'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design an Error-Budget Release Gate', section: 'SLOs, SRE & Error Budgets', level: 'medium', statement: 'Block risky releases when recent burn rate consumes the service error budget too quickly, while keeping the release path auditable.', explanation: 'OpenTelemetry emits release-tagged service signals, Prometheus evaluates multi-window burn rates, and the CI/GitOps controller pauses promotion when the budget gate fails. Recovery resumes after the error budget stabilizes.', services: ['opentelemetry', 'prometheus', 'github-actions', 'argocd'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design a Synthetic Canary Probing Network', section: 'SLOs, SRE & Error Budgets', level: 'easy', statement: 'Continuously probe critical user journeys from multiple regions and detect failures before customers report them.', explanation: 'Distributed k6 probes execute scripted journeys, publish latency and availability metrics to Prometheus, and Grafana visualizes regional differences. Page only on multi-window symptoms to reduce false positives.', services: ['k6', 'prometheus', 'grafana', 'pagerduty'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design an Automated Incident Slack & PagerDuty Bot', section: 'Incident Response & Postmortems', level: 'easy', statement: 'Turn actionable SLO alerts into deduplicated on-call incidents and a shared incident channel with status updates.', explanation: 'Prometheus alerts route through PagerDuty for deduplication and escalation. The incident workflow posts to the team channel and updates the public status only when an operator confirms customer impact.', services: ['prometheus', 'pagerduty', 'statuspage', 'notification-service'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design a Chaos Game-Day Fault Injection Suite', section: 'Incident Response & Postmortems', level: 'hard', statement: 'Run controlled failure experiments in a bounded environment and stop them automatically if customer-facing SLOs degrade.', explanation: 'Litmus injects scoped faults into Kubernetes; Prometheus observes the agreed steady-state metrics and PagerDuty raises an abort signal. Experiments use explicit blast-radius limits and rollback hooks.', services: ['litmus', 'k8s', 'prometheus', 'pagerduty'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a Split-Brain-Safe Database Failover', section: 'Multi-Region & Disaster Recovery', level: 'hard', statement: 'Fail a regional database over without allowing both old and new primaries to accept writes.', explanation: 'Route 53 directs clients only after health validation. Systems Manager fences the old writer before RDS promotion; CloudWatch tracks replication lag and recovery state. If fencing cannot be proven, failover stops rather than risk split brain.', services: ['aws-route53', 'aws-systems-manager', 'aws-rds', 'aws-cloudwatch'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design an Active-Active Global Read/Write Topology', section: 'Multi-Region & Disaster Recovery', level: 'hard', statement: 'Serve global reads and writes with bounded conflict behavior, regional failover, and observable replication health.', explanation: 'Global Cloud DNS and load balancing route to healthy regional services. Spanner provides globally consistent writes; Cloud Monitoring tracks latency and quorum health. Avoid independent writable replicas unless conflict resolution is explicitly designed.', services: ['gcp-cloud-dns', 'gcp-cloud-load-balancing', 'gcp-spanner', 'gcp-monitoring'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design an OpenTelemetry Collector Gateway Fleet', section: 'Cloud Observability & Telemetry', level: 'medium', statement: 'Collect telemetry from many workloads through a resilient gateway tier without overwhelming the backend during spikes.', explanation: 'OpenTelemetry agents batch and forward signals to horizontally scaled collectors. Kafka buffers bursts and decouples producers from Prometheus/Grafana backends; backpressure, sampling, and retry limits prevent telemetry from harming production.', services: ['opentelemetry', 'kafka', 'prometheus', 'grafana'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a High-Cardinality Metrics Cardinality Guard', section: 'Cloud Observability & Telemetry', level: 'medium', statement: 'Protect the metrics backend from unbounded labels while preserving useful service-level and deployment signals.', explanation: 'OpenTelemetry applies attribute allowlists and cardinality limits before ingestion. Prometheus records bounded metrics, Mimir provides scalable retention, and Grafana dashboards alert on series growth and dropped attributes.', services: ['opentelemetry', 'prometheus', 'mimir', 'grafana'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a FinOps Tagging & Chargeback Pipeline', section: 'FinOps & Cloud Cost Engineering', level: 'easy', statement: 'Normalize ownership and cost-center tags, detect missing metadata, and produce a chargeback view without silently misallocating spend.', explanation: 'A scheduled pipeline ingests billing exports and resource inventory, validates required tags, and stores normalized records for aggregation. Reports surface unallocated spend and send remediation tasks to service owners.', services: ['aws-s3', 'aws-athena', 'stream-processor', 'grafana'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design a Spot-Instance Fallback Compute Pool', section: 'FinOps & Cloud Cost Engineering', level: 'medium', statement: 'Use interruptible compute for fault-tolerant batch work while maintaining completion guarantees when capacity is reclaimed.', explanation: 'A queue buffers work, Auto Scaling launches a mixed spot/on-demand fleet, and workers checkpoint idempotent jobs before interruption. CloudWatch alarms on queue age and interruption rate trigger capacity fallback.', services: ['aws-sqs', 'aws-auto-scaling', 'aws-ec2', 'aws-cloudwatch'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design a VPC PrivateLink Egress-Saving Topology', section: 'AWS Well-Architected & Core Design', level: 'medium', statement: 'Keep service-to-AWS traffic on private endpoints and avoid routing data through public NAT when a private service endpoint is available.', explanation: 'Workloads in private VPC subnets reach supported AWS services through VPC endpoints/PrivateLink. Route only required external traffic through controlled egress; CloudWatch monitors endpoint and NAT utilization to validate savings.', services: ['aws-vpc', 'aws-privatelink', 'aws-s3', 'aws-cloudwatch'], edges: [[0,1],[1,2],[0,3]] },
  { title: 'Design an AWS Transit Gateway Hub-Spoke Network', section: 'AWS Well-Architected & Core Design', level: 'hard', statement: 'Connect isolated application VPCs and on-premises networks through a governed hub while preventing accidental transitive access.', explanation: 'Transit Gateway route tables separate workload, shared-services, and inspection attachments. Direct Connect terminates private enterprise connectivity; CloudWatch Flow Logs support route and security troubleshooting.', services: ['aws-vpc', 'aws-transit-gateway', 'aws-direct-connect', 'aws-cloudwatch'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design an AWS Aurora Global Database Architecture', section: 'AWS Well-Architected & Core Design', level: 'hard', statement: 'Serve low-latency regional reads and recover writes after a regional outage while making replication lag and failover explicit.', explanation: 'Aurora Global Database replicates from a designated primary to secondary regions. Route 53 health checks steer traffic after controlled promotion; CloudFront handles cacheable reads and Elastic Disaster Recovery supports required recovery of compute state.', services: ['aws-cloudfront', 'aws-aurora', 'aws-route53', 'aws-drs'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design an AWS SCP Guardrail & Break-Glass Flow', section: 'AWS Migration & Control Tower Landing Zone', level: 'medium', statement: 'Prevent risky account actions by default while preserving a time-bounded, audited emergency path for approved responders.', explanation: 'Control Tower establishes the governed account baseline. IAM roles and SCP boundaries restrict normal access; CloudTrail records changes and Security Hub aggregates findings. Break-glass access is separately approved, time-limited, and reviewed after use.', services: ['aws-control-tower', 'aws-iam', 'aws-cloudtrail', 'aws-security-hub'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design an AWS DMS Zero-Downtime Cutover', section: 'AWS Migration & Control Tower Landing Zone', level: 'hard', statement: 'Move a relational workload to AWS with continuous replication, validation, and a reversible traffic cutover.', explanation: 'A deployment pipeline provisions the target and migration workflow. Application and database checks verify replication lag and row parity before Route 53 shifts traffic; CloudWatch records cutover metrics and rollback criteria.', services: ['aws-codepipeline', 'aws-ec2', 'aws-rds', 'aws-route53', 'aws-cloudwatch'], edges: [[0,1],[1,2],[2,3],[2,4]] },
  { title: 'Design an Azure Front Door + AKS Private Cluster', section: 'Azure Well-Architected & Core Design', level: 'hard', statement: 'Expose a global application through Azure Front Door while keeping AKS nodes and data services on private network paths.', explanation: 'Front Door provides global entry and WAF; traffic reaches private AKS through the approved ingress path. Managed identities avoid embedded credentials, Private Link connects Azure SQL, and Azure Monitor tracks health without exposing the cluster API or database publicly.', services: ['az-front-door', 'az-aks', 'az-vnet', 'az-managed-identity', 'az-private-link', 'az-sql', 'az-monitor'], edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[1,6]] },
  { title: 'Design an Azure Cosmos DB Multi-Region Write App', section: 'Azure Well-Architected & Core Design', level: 'hard', statement: 'Serve a global app with Cosmos DB multi-region writes while making consistency, conflict resolution, and regional failover explicit.', explanation: 'Front Door routes users to healthy regional application instances. Cosmos DB multi-region writes use a documented conflict policy and consistency level; managed identities secure access and Azure Monitor tracks replication and conflict metrics.', services: ['az-front-door', 'az-aks', 'az-cosmos', 'az-managed-identity', 'az-monitor'], edges: [[0,1],[1,2],[1,3],[2,4]] },
  { title: 'Design an Azure Managed Identity Key Vault Flow', section: 'Azure Well-Architected & Core Design', level: 'easy', statement: 'Let an application retrieve only its required secrets without storing service-principal credentials in code or deployment variables.', explanation: 'AKS workload identity exchanges a short-lived token for a narrowly scoped Key Vault role. The application reads secrets at runtime, while Azure Monitor records access and failure signals without logging secret values.', services: ['az-aks', 'az-managed-identity', 'az-key-vault', 'az-monitor'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design an Azure Policy Compliance & Remediation Loop', section: 'Azure CAF Migration & Landing Zone', level: 'medium', statement: 'Detect non-compliant Azure resources, block preventable drift, and remediate existing violations with an auditable owner trail.', explanation: 'Azure Policy evaluates resources and denies prohibited configurations at deployment. Azure DevOps runs reviewed remediation-as-code; Azure Monitor and Activity Logs report drift and remediation outcomes to platform owners.', services: ['az-policy', 'az-devops', 'az-vnet', 'az-monitor'], edges: [[0,1],[1,2],[2,3]] },
  { title: 'Design an Azure ExpressRoute Hybrid Network', section: 'Azure CAF Migration & Landing Zone', level: 'hard', statement: 'Connect on-premises workloads to Azure privately with redundant circuits, controlled routing, and monitored failover.', explanation: 'ExpressRoute terminates private connectivity into a hub VNet. Azure Firewall inspects allowed paths to private AKS services; route health and circuit utilization are monitored before failover is declared.', services: ['az-expressroute', 'az-vnet', 'az-firewall', 'az-aks', 'az-monitor'], edges: [[0,1],[1,2],[2,3],[1,4]] },
  { title: 'Design a GCP Cloud Run Serverless Microservices Mesh', section: 'Google Cloud Architecture Framework', level: 'easy', statement: 'Route requests to independently deployed Cloud Run services while preserving service identity, retries, and dependency telemetry.', explanation: 'Global load balancing routes to Cloud Run services. Pub/Sub handles asynchronous events, Cloud SQL owns transactional state, and Cloud Monitoring tracks each service boundary; retries are bounded and idempotent.', services: ['gcp-cloud-load-balancing', 'gcp-cloud-run', 'gcp-pubsub', 'gcp-cloud-sql', 'gcp-monitoring'], edges: [[0,1],[1,2],[1,3],[1,4]] },
  { title: 'Design a GCP BigQuery Streaming Analytics Lakehouse', section: 'Google Cloud Architecture Framework', level: 'medium', statement: 'Ingest ordered events, transform them with bounded-lateness handling, and expose governed analytics in BigQuery.', explanation: 'Pub/Sub buffers producers, Dataflow performs streaming transforms and dead-letter handling, and BigQuery stores partitioned analytical tables. Cloud Monitoring tracks backlog, late data, and pipeline errors.', services: ['gcp-pubsub', 'gcp-dataflow', 'gcp-bigquery', 'gcp-monitoring'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design a GCP VPC Service Controls Perimeter', section: 'GCP Migration & Enterprise Landing Zone', level: 'hard', statement: 'Reduce data exfiltration risk around sensitive services while keeping approved identities and audit visibility inside the boundary.', explanation: 'Cloud IAM applies least privilege, VPC Service Controls restricts supported managed-service data paths, and Security Command Center plus Cloud Logging expose violations for incident response. Test perimeter ingress/egress rules before enforcement.', services: ['gcp-iam', 'gcp-vpc', 'gcp-scc', 'gcp-logging'], edges: [[0,1],[1,2],[1,3]] },
  { title: 'Design a GCP Migrate to Containers Modernization Wave', section: 'GCP Migration & Enterprise Landing Zone', level: 'medium', statement: 'Modernize a set of VM workloads into GKE in controlled waves with artifact provenance, health gates, and a rollback path.', explanation: 'Compute Engine workloads are containerized and pushed to Artifact Registry. Cloud Deploy promotes signed releases through GKE environments, while Cloud Logging captures migration health and rollback events.', services: ['gcp-compute-engine', 'gcp-artifact-registry', 'gcp-cloud-deploy', 'gcp-gke', 'gcp-logging'], edges: [[0,1],[1,2],[2,3],[3,4]] },
]

export const PROBLEMS_CLOUD: Problem[] = [
  ...PLAYABLE_CLOUD,
  ...CATALOG_CLOUD.map((entry, i) => {
    const idx = i + 13
    const id = `CLD${String(idx).padStart(4, '0')}`
    const fixId = `FTC${String(idx).padStart(4, '0')}`
    const nodes = [n('client', 'web-client', 0), ...entry.services.map((type, j) => n(`svc-${j}`, type, j + 1, j % 2))]
    const edges = e(['client', 'svc-0'], ...entry.edges.map(([from, to]) => [`svc-${from}`, `svc-${to}`] as [string, string]))
    const brokenServices = entry.services.slice(0, -1)
    const brokenIds = new Set(['client', ...brokenServices.map((_, j) => `svc-${j}`)])
    const points = Math.floor(100 / entry.services.length)
    return {
      id, buildId: id, fixId,
      slug: entry.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      title: entry.title, track: 'cloud' as const, section: entry.section, level: entry.level,
      minutes: entry.level === 'easy' ? 15 : entry.level === 'medium' ? 25 : 35,
      concepts: ['cloud architecture', 'platform engineering'],
      statement: entry.statement,
      hint: `Consider ${entry.services.map(type => COMPONENT_MAP[type]?.label ?? type).join(' → ')}.`,
      reference: entry.explanation,
      required: entry.services,
      requirements: entry.services.map((component, j) => ({
        id: `r${j + 1}`,
        text: `${COMPONENT_MAP[component]?.label ?? component} is included in the architecture`,
        check: { type: 'hasComponent' as const, component },
        points: j === entry.services.length - 1 ? 100 - points * (entry.services.length - 1) : points,
      })),
      solution: {
        nodes,
        edges,
        explain: entry.explanation,
      },
      broken: {
        nodes: nodes.filter(node => brokenIds.has(node.id)),
        edges: edges.filter(([source, target]) => source !== 'client' && brokenIds.has(source) && brokenIds.has(target)),
      },
      playable: true,
    }
  }),
]
