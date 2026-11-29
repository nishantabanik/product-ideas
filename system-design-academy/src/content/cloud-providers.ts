import type { CloudProviderId, CloudProviderSpec, CloudStageDecision, CloudStageId } from './types'

/** Base rows omit the fields that the enrichment pass below fills in for every provider. */
type BaseProvider = Omit<CloudProviderSpec, 'design' | 'migration' | 'landingZone' | 'stages'> & {
  design: Omit<CloudProviderSpec['design'], 'framework'>
  migration: Omit<CloudProviderSpec['migration'], 'methodology'>
  landingZone: Omit<CloudProviderSpec['landingZone'], 'framework' | 'hierarchy'> & { accountHierarchy: string[] }
  stages: (Omit<CloudProviderSpec['stages'][number], 'services' | 'decisions'>)[]
}

const BASE_CLOUD_PROVIDERS: BaseProvider[] = [
  {
    id: 'aws',
    name: 'Amazon Web Services (AWS)',
    tagline: 'Well-Architected Design, 7Rs Migration, Control Tower Landing Zones, and Multi-Account Governance.',
    guideSlugs: ['aws-cloud-architecture', 'aws-migration-landing-zone', 'multi-region-disaster-recovery'],
    problemIds: ['CLD0006', 'CLD0007', 'CLD0005', 'CLD0031', 'CLD0032', 'CLD0033', 'CLD0034', 'CLD0035'],
    design: {
      summary: 'Design resilient, cost-optimised multi-AZ and multi-region AWS workloads aligned to the 6 AWS Well-Architected Pillars.',
      pillars: [
        { name: 'Operational Excellence', focus: 'CloudFormation/CDK/Terraform IaC, Systems Manager automation, and tested runbooks' },
        { name: 'Security', focus: 'IAM least privilege, KMS envelope encryption, GuardDuty, and Security Hub' },
        { name: 'Reliability', focus: 'Multi-AZ ALB/EKS/RDS, Route 53 failover, and SQS/SNS decoupling' },
        { name: 'Performance Efficiency', focus: 'CloudFront edge caching, ElastiCache, Graviton compute, and Aurora' },
        { name: 'Cost Optimisation', focus: 'Compute Savings Plans, Spot instances, S3 Intelligent-Tiering, and VPC Endpoints' },
        { name: 'Sustainability', focus: 'Graviton ARM64 efficiency, serverless scale-to-zero, and storage lifecycle policies' },
      ],
      referenceServices: ['Amazon VPC', 'ALB / CloudFront', 'EKS / ECS Fargate', 'Aurora / RDS', 'DynamoDB', 'SQS / EventBridge'],
      guideSlugs: ['aws-cloud-architecture'],
      problemIds: ['CLD0031', 'CLD0032', 'CLD0033'],
    },
    migration: {
      summary: 'Execute structured AWS migrations using the 7Rs framework across Assess, Mobilise, and Migrate & Modernise waves.',
      strategies: ['Rehost (AWS MGN)', 'Replatform (RDS/ECS)', 'Refactor (Lambda/EKS)', 'Repurchase (SaaS)', 'Relocate (VMware Cloud)', 'Retain', 'Retire'],
      phases: ['1. Portfolio Discovery & TCO (Migration Evaluator)', '2. Landing Zone & Pilot Wave (Mobilise)', '3. Bulk Cutover (AWS MGN + DMS CDC)', '4. Cloud-Native Modernisation'],
      tooling: ['AWS Application Migration Service (MGN)', 'AWS Database Migration Service (DMS)', 'AWS DataSync & Snowball', 'Migration Hub'],
      guideSlugs: ['aws-migration-landing-zone'],
      problemIds: ['CLD0007', 'CLD0035'],
    },
    landingZone: {
      summary: 'Multi-account isolation built with AWS Organizations, Control Tower Account Factory, and preventive Service Control Policies (SCPs).',
      accountHierarchy: [
        'Management Account (Billing & Organizations only)',
        'Security OU -> Log Archive Account + Security Tooling Account',
        'Infrastructure OU -> Shared Network Account (Transit Gateway, Route 53)',
        'Workloads OU -> Isolated Prod & Non-Prod Accounts per service/team',
      ],
      guardrails: [
        'SCP: Deny root user actions and unapproved AWS regions',
        'SCP: Prevent disabling CloudTrail, GuardDuty, or Config',
        'AWS Config Conformance Packs for continuous drift detection',
      ],
      sharedServices: ['AWS IAM Identity Center (SSO)', 'AWS Transit Gateway', 'Centralised CloudTrail + S3 Log Archive', 'AWS RAM'],
      guideSlugs: ['aws-migration-landing-zone'],
      problemIds: ['CLD0006', 'CLD0034'],
    },
    stages: [
      {
        id: 'architecture',
        title: 'AWS Cloud Architecture',
        summary: 'Multi-AZ compute, managed relational/NoSQL data, and edge delivery patterns.',
        checklist: ['Spread compute across >= 3 AZs in private subnets', 'Use CloudFront + WAF in front of ALB', 'Decouple async work with SQS/DLQ'],
        keyServices: ['EC2 / EKS / Lambda', 'ALB / CloudFront', 'RDS Aurora / DynamoDB'],
        guideSlugs: ['aws-cloud-architecture'],
        problemIds: ['CLD0031', 'CLD0033'],
        defaultNodes: [
          { id: 'c', type: 'web-client', x: 40, y: 200 },
          { id: 'cdn', type: 'cdn', x: 260, y: 200, label: 'CloudFront' },
          { id: 'lb', type: 'load-balancer', x: 480, y: 200, label: 'ALB' },
          { id: 'app', type: 'app-server', x: 700, y: 200, label: 'EKS / ECS' },
        ],
        defaultEdges: [['c', 'cdn'], ['cdn', 'lb'], ['lb', 'app']],
      },
      {
        id: 'migration',
        title: 'AWS Cloud Migration',
        summary: '7Rs assessment, MGN block replication, and DMS CDC database cutovers.',
        checklist: ['Map application dependencies with Migration Hub', 'Replicate databases with AWS DMS + validation', 'Run DNS weighted cutover with rollback plan'],
        keyServices: ['AWS MGN', 'AWS DMS', 'AWS DataSync'],
        guideSlugs: ['aws-migration-landing-zone'],
        problemIds: ['CLD0007', 'CLD0035'],
      },
      {
        id: 'landing-zone',
        title: 'AWS Landing Zone',
        summary: 'Control Tower account vending, OU hierarchy, and SCP preventive guardrails.',
        checklist: ['Isolate Management, Security, Shared Network, and Workload accounts', 'Enforce SCPs blocking public S3 and unapproved regions', 'Centralise CloudTrail into immutable Log Archive'],
        keyServices: ['AWS Control Tower', 'AWS Organizations', 'Account Factory for Terraform'],
        guideSlugs: ['aws-migration-landing-zone'],
        problemIds: ['CLD0006', 'CLD0034'],
      },
      {
        id: 'networking',
        title: 'AWS Networking & Hybrid',
        summary: 'VPC CIDR planning, Transit Gateway hub-spoke, PrivateLink, and Direct Connect.',
        checklist: ['Use non-overlapping VPC CIDRs across accounts', 'Attach S3/DynamoDB Gateway Endpoints to avoid NAT egress', 'Terminate Direct Connect in Shared Network account'],
        keyServices: ['Amazon VPC', 'AWS Transit Gateway', 'AWS PrivateLink', 'AWS Direct Connect'],
        guideSlugs: ['aws-cloud-architecture'],
        problemIds: ['CLD0031', 'CLD0032'],
      },
      {
        id: 'identity-security',
        title: 'AWS Identity & Security',
        summary: 'IAM Identity Center SSO, OIDC federation, KMS CMKs, and GuardDuty threat detection.',
        checklist: ['Eliminate static IAM access keys via OIDC & IAM Roles', 'Enable GuardDuty, Security Hub, and Inspector org-wide', 'Encrypt EBS, RDS, and S3 with KMS CMKs'],
        keyServices: ['IAM Identity Center', 'AWS KMS', 'Amazon GuardDuty', 'AWS Security Hub'],
        guideSlugs: ['cloud-zero-trust-security'],
        problemIds: ['CLD0012', 'CLD0034'],
      },
      {
        id: 'operations',
        title: 'AWS Operations & FinOps',
        summary: 'CloudWatch SLOs, Systems Manager automation, Cost Explorer, and Savings Plans.',
        checklist: ['Enforce Cost Allocation Tags via Tag Policies', 'Monitor error budgets in CloudWatch / Managed Prometheus', 'Cover steady-state compute with Compute Savings Plans'],
        keyServices: ['CloudWatch', 'AWS Systems Manager', 'AWS Cost Explorer', 'AWS Budgets'],
        guideSlugs: ['slo-sre-error-budgets', 'finops-cloud-cost-engineering'],
        problemIds: ['CLD0004', 'CLD0029'],
      },
    ],
  },
  {
    id: 'azure',
    name: 'Microsoft Azure',
    tagline: 'Azure Well-Architected Design, Azure Migrate Waves, CAF Hub-Spoke Landing Zones, and Entra ID Security.',
    guideSlugs: ['azure-cloud-architecture', 'azure-migration-landing-zone', 'multi-region-disaster-recovery'],
    problemIds: ['CLD0008', 'CLD0009', 'CLD0036', 'CLD0037', 'CLD0038', 'CLD0039', 'CLD0040'],
    design: {
      summary: 'Design enterprise Azure systems aligned to the Azure Well-Architected Framework using Availability Zones, Private Link, and PaaS primitives.',
      pillars: [
        { name: 'Reliability', focus: 'Availability Zones, Azure Site Recovery, and Cosmos DB multi-region replication' },
        { name: 'Security', focus: 'Microsoft Entra ID, Managed Identities, Key Vault RBAC, and Defender for Cloud' },
        { name: 'Cost Optimisation', focus: 'Azure Hybrid Benefit, Reserved Instances, and AKS/App Service autoscale' },
        { name: 'Operational Excellence', focus: 'Bicep/Terraform IaC, Azure Monitor SLOs, and Deployment Stacks' },
        { name: 'Performance Efficiency', focus: 'Azure Front Door edge, Premium SSD, and Managed Redis Enterprise' },
      ],
      referenceServices: ['Azure Front Door', 'Azure Kubernetes Service (AKS)', 'Azure SQL / Cosmos DB', 'Azure Service Bus', 'Azure Key Vault'],
      guideSlugs: ['azure-cloud-architecture'],
      problemIds: ['CLD0036', 'CLD0037', 'CLD0038'],
    },
    migration: {
      summary: 'Cloud Adoption Framework (CAF) migration across Assess, Migrate, and Optimise stages using Azure Migrate and Azure DMS.',
      strategies: ['Rehost (Azure Migrate)', 'Refactor (App Service / AKS)', 'Rearchitect (Functions / Cosmos DB)', 'Rebuild', 'Replace (Microsoft SaaS)'],
      phases: ['1. Discovery & Dependency Mapping (Azure Migrate)', '2. CAF Landing Zone Readiness', '3. VM & Database Replication (Azure Migrate + DMS)', '4. Cutover & Azure Hybrid Benefit'],
      tooling: ['Azure Migrate', 'Azure Database Migration Service (DMS)', 'Azure Site Recovery', 'Azure Data Box'],
      guideSlugs: ['azure-migration-landing-zone'],
      problemIds: ['CLD0009', 'CLD0039'],
    },
    landingZone: {
      summary: 'Enterprise-scale Azure Landing Zone structured with Management Groups, Subscription Democratisation, Azure Policy, and Hub-Spoke VNets.',
      accountHierarchy: [
        'Tenant Root Group -> Platform & Landing Zones Management Groups',
        'Platform: Identity Subscription, Management Subscription, Connectivity Hub Subscription',
        'Landing Zones -> Corp (connected to Hub) & Online (internet-facing) Subscriptions',
        'Sandbox & Decommissioned Management Groups',
      ],
      guardrails: [
        'Azure Policy: Enforce allowed regions, TLS 1.2+, and mandatory cost tags',
        'Azure Policy: Deny public IP creation on spoke NICs',
        'Resource Locks (CanNotDelete) on Connectivity Hub & ExpressRoute',
      ],
      sharedServices: ['Microsoft Entra ID', 'Azure Firewall & Bastion (Hub)', 'Log Analytics Workspace', 'Azure Private DNS Zones'],
      guideSlugs: ['azure-migration-landing-zone'],
      problemIds: ['CLD0008', 'CLD0039'],
    },
    stages: [
      {
        id: 'architecture',
        title: 'Azure Cloud Architecture',
        summary: 'Zone-redundant AKS, App Service, Azure SQL, and global Azure Front Door routing.',
        checklist: ['Deploy AKS and Azure SQL across 3 Availability Zones', 'Terminate TLS/WAF at Azure Front Door + App Gateway', 'Use Service Bus for reliable enterprise messaging'],
        keyServices: ['Azure Front Door', 'AKS', 'Azure SQL / Cosmos DB', 'Azure Service Bus'],
        guideSlugs: ['azure-cloud-architecture'],
        problemIds: ['CLD0036', 'CLD0037'],
        defaultNodes: [
          { id: 'c', type: 'web-client', x: 40, y: 200 },
          { id: 'gw', type: 'api-gateway', x: 260, y: 200, label: 'Front Door' },
          { id: 'app', type: 'app-server', x: 480, y: 200, label: 'AKS Cluster' },
          { id: 'db', type: 'postgres', x: 700, y: 200, label: 'Azure SQL' },
        ],
        defaultEdges: [['c', 'gw'], ['gw', 'app'], ['app', 'db']],
      },
      {
        id: 'migration',
        title: 'Azure Cloud Migration',
        summary: 'Azure Migrate appliance discovery, VM replication, and DMS SQL cutovers.',
        checklist: ['Run Azure Migrate dependency analysis & right-sizing', 'Test failover in isolated migration VNet before cutover', 'Apply Azure Hybrid Benefit for Windows/SQL licenses'],
        keyServices: ['Azure Migrate', 'Azure DMS', 'Azure Site Recovery'],
        guideSlugs: ['azure-migration-landing-zone'],
        problemIds: ['CLD0009'],
      },
      {
        id: 'landing-zone',
        title: 'Azure CAF Landing Zone',
        summary: 'Management Group hierarchy, Azure Policy initiatives, and subscription vending.',
        checklist: ['Separate Platform (Identity/Management/Connectivity) from Workload subscriptions', 'Assign CAF baseline Azure Policy initiatives at Management Group scope', 'Centralise Defender for Cloud and Log Analytics'],
        keyServices: ['Azure Management Groups', 'Azure Policy', 'Azure Blueprints / Bicep'],
        guideSlugs: ['azure-migration-landing-zone'],
        problemIds: ['CLD0008', 'CLD0039'],
      },
      {
        id: 'networking',
        title: 'Azure Hub-Spoke & ExpressRoute',
        summary: 'Central Hub VNet with Azure Firewall, VNet Peering, Private Link, and ExpressRoute.',
        checklist: ['Peer spoke VNets to central Hub VNet with UDRs via Azure Firewall', 'Expose PaaS data services solely over Private Endpoints', 'Use ExpressRoute with VPN failover for hybrid connectivity'],
        keyServices: ['Azure Virtual Network', 'Azure Firewall', 'Azure Private Link', 'ExpressRoute'],
        guideSlugs: ['azure-cloud-architecture'],
        problemIds: ['CLD0040'],
      },
      {
        id: 'identity-security',
        title: 'Azure Entra ID & Zero Trust',
        summary: 'Managed Identities, PIM just-in-time admin, Key Vault RBAC, and Defender for Cloud.',
        checklist: ['Use Managed Identities instead of service principal secrets', 'Require Privileged Identity Management (PIM) for Owner/Contributor', 'Enable Defender for Cloud across all subscriptions'],
        keyServices: ['Microsoft Entra ID', 'Azure Key Vault', 'Microsoft Defender for Cloud'],
        guideSlugs: ['azure-cloud-architecture', 'cloud-zero-trust-security'],
        problemIds: ['CLD0038', 'CLD0012'],
      },
      {
        id: 'operations',
        title: 'Azure Monitor & FinOps',
        summary: 'Log Analytics workspaces, Application Insights, Azure Advisor, and Cost Management.',
        checklist: ['Route diagnostic settings from all resources to central Log Analytics', 'Configure Azure Monitor SLO alerts & Action Groups', 'Track Reservations & Hybrid Benefit in Azure Cost Management'],
        keyServices: ['Azure Monitor', 'Log Analytics', 'Azure Cost Management', 'Azure Advisor'],
        guideSlugs: ['cloud-observability-stack', 'finops-cloud-cost-engineering'],
        problemIds: ['CLD0004', 'CLD0029'],
      },
    ],
  },
  {
    id: 'gcp',
    name: 'Google Cloud Platform (GCP)',
    tagline: 'Global VPC & Anycast Architecture, GKE/Spanner Design, Enterprise Org/Folder Landing Zones, and VPC-SC.',
    guideSlugs: ['gcp-cloud-architecture', 'gcp-migration-landing-zone', 'multi-region-disaster-recovery'],
    problemIds: ['CLD0010', 'CLD0011', 'CLD0041', 'CLD0042', 'CLD0043', 'CLD0044'],
    design: {
      summary: 'Design globally distributed GCP systems using Global VPCs, Anycast Load Balancing, GKE Autopilot, Cloud Run, and Spanner.',
      pillars: [
        { name: 'Operational Excellence', focus: 'Terraform Cloud Foundation Toolkit, Cloud Monitoring, and Cloud Deploy' },
        { name: 'Security', focus: 'Cloud IAM, Workload Identity Federation, VPC Service Controls, and Cloud KMS' },
        { name: 'Reliability', focus: 'Global Anycast Load Balancing, Regional GKE, and Cloud Spanner multi-region' },
        { name: 'Performance Efficiency', focus: 'Cloud CDN, BigQuery BI Engine, and Memorystore caching' },
        { name: 'Cost Optimisation', focus: 'Committed Use Discounts, Spot VMs, and Cloud Run scale-to-zero' },
      ],
      referenceServices: ['Cloud Load Balancing (Anycast)', 'GKE Autopilot', 'Cloud Run', 'Cloud Spanner / Cloud SQL', 'BigQuery', 'Pub/Sub'],
      guideSlugs: ['gcp-cloud-architecture'],
      problemIds: ['CLD0011', 'CLD0041', 'CLD0042'],
    },
    migration: {
      summary: 'Move VMs, containers, and databases to GCP using Migrate to Virtual Machines, Migrate to Containers, and Database Migration Service.',
      strategies: ['Lift & Shift (Migrate to VMs)', 'Improve & Move (Migrate to Containers / GKE)', 'Rip & Replace (Cloud Run / BigQuery / Spanner)'],
      phases: ['1. StratoZone / Migration Center Discovery', '2. Org/Folder/Shared VPC Foundation', '3. Streaming VM & DMS DB Migration', '4. GKE/Cloud Run Modernisation'],
      tooling: ['GCP Migration Center', 'Migrate to Virtual Machines', 'Migrate to Containers', 'Database Migration Service (DMS)'],
      guideSlugs: ['gcp-migration-landing-zone'],
      problemIds: ['CLD0044'],
    },
    landingZone: {
      summary: 'Resource hierarchy built on Organization -> Folders -> Projects, Shared VPC host/service separation, Org Policies, and VPC Service Controls.',
      accountHierarchy: [
        'Organization Node (linked to Cloud Identity)',
        'Bootstrap & Common Folders (Seed, Logging, Shared Network Host Project)',
        'Environment Folders (Production, Non-Production, Sandbox)',
        'Workload Service Projects attached to Shared VPC',
      ],
      guardrails: [
        'Org Policy: Disable service account key creation and external IPs on VMs',
        'Org Policy: Restrict resource locations and enforce uniform bucket-level access',
        'VPC Service Controls (VPC-SC) perimeters around BigQuery, GCS, and Secret Manager',
      ],
      sharedServices: ['Shared VPC Host Project', 'Cloud Interconnect & Cloud NAT', 'Aggregated Cloud Audit Logs Sink', 'Cloud KMS'],
      guideSlugs: ['gcp-migration-landing-zone'],
      problemIds: ['CLD0010', 'CLD0043'],
    },
    stages: [
      {
        id: 'architecture',
        title: 'GCP Cloud Architecture',
        summary: 'Global Anycast load balancing, GKE Autopilot, Cloud Run, and Cloud Spanner.',
        checklist: ['Use Global External Application LB for single-Anycast-IP multi-region routing', 'Prefer Cloud Run for stateless HTTP services and GKE Autopilot for K8s', 'Use Pub/Sub + Dataflow for streaming pipelines'],
        keyServices: ['Cloud Load Balancing', 'GKE Autopilot', 'Cloud Run', 'Cloud Spanner', 'BigQuery'],
        guideSlugs: ['gcp-cloud-architecture'],
        problemIds: ['CLD0011', 'CLD0041', 'CLD0042'],
        defaultNodes: [
          { id: 'c', type: 'web-client', x: 40, y: 200 },
          { id: 'lb', type: 'load-balancer', x: 260, y: 200, label: 'Anycast LB' },
          { id: 'gke', type: 'app-server', x: 480, y: 200, label: 'GKE / Cloud Run' },
          { id: 'db', type: 'postgres', x: 700, y: 200, label: 'Cloud Spanner' },
        ],
        defaultEdges: [['c', 'lb'], ['lb', 'gke'], ['gke', 'db']],
      },
      {
        id: 'migration',
        title: 'GCP Cloud Migration',
        summary: 'Migration Center TCO, streaming VM replication, and Migrate to Containers.',
        checklist: ['Assess fleet with GCP Migration Center', 'Stream VM disks via Migrate to Virtual Machines with test clones', 'Modernise stateless apps onto GKE via Migrate to Containers'],
        keyServices: ['Migration Center', 'Migrate to Virtual Machines', 'Migrate to Containers', 'DMS'],
        guideSlugs: ['gcp-migration-landing-zone'],
        problemIds: ['CLD0044'],
      },
      {
        id: 'landing-zone',
        title: 'GCP Enterprise Landing Zone',
        summary: 'Org -> Folders -> Projects, Cloud Foundation Toolkit, and Org Policy constraints.',
        checklist: ['Separate Shared VPC Host Project from Workload Service Projects', 'Enforce Org Policies blocking SA key creation and public buckets', 'Route Org-level Audit Logs to BigQuery & locked GCS'],
        keyServices: ['Resource Manager', 'Organization Policy', 'Cloud Foundation Toolkit'],
        guideSlugs: ['gcp-migration-landing-zone'],
        problemIds: ['CLD0010'],
      },
      {
        id: 'networking',
        title: 'GCP Global VPC & Interconnect',
        summary: 'Global VPC routing, Shared VPC subnets, Private Service Connect, and Cloud Interconnect.',
        checklist: ['Share regional subnets from Host Project to Service Projects', 'Enable Private Google Access & Private Service Connect', 'Pair Dedicated Interconnects across 2 metro locations for 99.99% SLA'],
        keyServices: ['Shared VPC', 'Private Service Connect', 'Cloud Interconnect', 'Cloud Armor'],
        guideSlugs: ['gcp-cloud-architecture'],
        problemIds: ['CLD0011', 'CLD0043'],
      },
      {
        id: 'identity-security',
        title: 'GCP Identity, KMS & VPC-SC',
        summary: 'Workload Identity Federation, VPC Service Controls perimeters, and Binary Authorization.',
        checklist: ['Use Workload Identity Federation for CI/CD & GKE pods (zero JSON keys)', 'Wrap sensitive data projects in VPC Service Controls perimeters', 'Enforce Binary Authorization for signed GKE container images'],
        keyServices: ['Workload Identity', 'VPC Service Controls', 'Cloud KMS', 'Security Command Center'],
        guideSlugs: ['gcp-migration-landing-zone', 'cloud-zero-trust-security'],
        problemIds: ['CLD0043', 'CLD0012'],
      },
      {
        id: 'operations',
        title: 'GCP Cloud Monitoring & FinOps',
        summary: 'Cloud Monitoring SLOs, Cloud Trace, BigQuery billing export, and Committed Use Discounts.',
        checklist: ['Define SLOs & burn-rate alerts in Cloud Monitoring', 'Export Cloud Billing to BigQuery for unit-cost dashboards', 'Purchase flexible Compute Engine CUDs and GKE Autopilot reservations'],
        keyServices: ['Cloud Monitoring', 'Cloud Trace', 'Cloud Billing Export', 'Active Assist'],
        guideSlugs: ['cloud-observability-stack', 'finops-cloud-cost-engineering'],
        problemIds: ['CLD0004', 'CLD0029'],
      },
    ],
  },
]

export const cloudProviderById = (id: CloudProviderId): CloudProviderSpec | undefined =>
  CLOUD_PROVIDERS.find(p => p.id === id)

/* ────────────────────────────────────────────────────────────────────────────
 * Stage enrichment: palette service ids + one graded decision per stage.
 * Kept separate from the prose above so the copy stays readable and every
 * provider/stage pair is guaranteed to have a service set and a decision.
 * ──────────────────────────────────────────────────────────────────────────── */

const STAGE_SERVICES: Record<CloudProviderId, Record<CloudStageId, string[]>> = {
  aws: {
    architecture: ['aws-cloudfront', 'aws-elb', 'aws-eks', 'aws-aurora', 'aws-dynamodb'],
    migration: ['aws-s3', 'aws-rds', 'aws-glue', 'aws-backup'],
    'landing-zone': ['aws-iam', 'aws-cloudtrail', 'aws-vpc', 'aws-backup'],
    networking: ['aws-vpc', 'aws-transit-gateway', 'aws-privatelink', 'aws-direct-connect'],
    'identity-security': ['aws-iam', 'aws-kms', 'aws-guardduty', 'aws-security-hub'],
    operations: ['aws-cloudwatch', 'aws-systems-manager', 'aws-managed-prometheus', 'aws-backup'],
  },
  azure: {
    architecture: ['az-front-door', 'az-app-gateway', 'az-aks', 'az-sql', 'az-cosmos'],
    migration: ['az-storage', 'az-sql', 'az-data-factory', 'az-backup'],
    'landing-zone': ['az-policy', 'az-vnet', 'az-managed-identity', 'az-monitor'],
    networking: ['az-vnet', 'az-expressroute', 'az-private-link', 'az-firewall'],
    'identity-security': ['az-managed-identity', 'az-key-vault', 'az-defender', 'az-sentinel'],
    operations: ['az-monitor', 'az-app-insights', 'az-log-analytics', 'az-backup'],
  },
  gcp: {
    architecture: ['gcp-cloud-cdn', 'gcp-cloud-load-balancing', 'gcp-gke', 'gcp-cloud-sql', 'gcp-spanner'],
    migration: ['gcp-cloud-storage', 'gcp-cloud-sql', 'gcp-dataflow', 'gcp-dataproc'],
    'landing-zone': ['gcp-iam', 'gcp-vpc', 'gcp-logging', 'gcp-kms'],
    networking: ['gcp-vpc', 'gcp-interconnect', 'gcp-cloud-nat', 'gcp-armor'],
    'identity-security': ['gcp-iam', 'gcp-kms', 'gcp-scc', 'gcp-iap'],
    operations: ['gcp-monitoring', 'gcp-logging', 'gcp-trace', 'gcp-cloud-build'],
  },
}

const DECISION: Record<CloudProviderId, Record<CloudStageId, CloudStageDecision>> = {
  aws: {
    architecture: {
      id: 'aws-arch-az',
      prompt: 'A payment API must survive the loss of one Availability Zone. What is the right default?',
      options: [
        { id: 'multi-az', label: 'Run stateless compute and a Multi-AZ database across at least three AZs', correct: true, rationale: 'Three AZs keep quorum and capacity after one zone is lost, and Multi-AZ RDS/Aurora fails over without data loss.' },
        { id: 'single-az', label: 'Run everything in one AZ and rely on fast instance replacement', correct: false, rationale: 'A single AZ is a single blast radius; replacement cannot help when the whole zone is unavailable.' },
        { id: 'backup-only', label: 'Stay single-AZ and restore from snapshots after an outage', correct: false, rationale: 'Snapshot restore has an hours-long RTO and loses recent writes, which is unacceptable for payments.' },
      ],
    },
    migration: {
      id: 'aws-mig-wave',
      prompt: 'Which migration strategy should most of a large VM estate use first?',
      options: [
        { id: 'rehost', label: 'Rehost with AWS MGN, then replatform selected services', correct: true, rationale: 'Rehosting preserves behaviour and shortens the first wave; replatforming is applied where managed services cut real operational cost.' },
        { id: 'big-bang-refactor', label: 'Refactor every application to serverless before cutover', correct: false, rationale: 'A full refactor before migration multiplies risk and delays the cutover for little early benefit.' },
        { id: 'retain-all', label: 'Retain all workloads on-premises indefinitely', correct: false, rationale: 'Retaining everything avoids the migration benefit and leaves the estate unmanaged.' },
      ],
    },
    'landing-zone': {
      id: 'aws-lz-accounts',
      prompt: 'Where should production workloads run in an AWS Control Tower landing zone?',
      options: [
        { id: 'workloads-ou', label: 'In dedicated workload accounts under a Workloads OU, with SCP guardrails', correct: true, rationale: 'Account isolation bounds blast radius, and SCPs prevent region, root, and logging bypass across the OU.' },
        { id: 'management', label: 'In the management account so billing and workloads share one place', correct: false, rationale: 'Mixing workloads with the management account weakens the security boundary and risks the whole organisation.' },
        { id: 'shared-network', label: 'In the shared network account next to Transit Gateway', correct: false, rationale: 'The shared network account should host connectivity only; workloads there widen the network blast radius.' },
      ],
    },
    networking: {
      id: 'aws-net-egress',
      prompt: 'How do you stop S3 traffic from consuming NAT gateway capacity?',
      options: [
        { id: 'gateway-endpoint', label: 'Attach an S3 gateway VPC endpoint to every workload route table', correct: true, rationale: 'Gateway endpoints keep S3 traffic on the AWS backbone and remove NAT data-processing charges.' },
        { id: 'bigger-nat', label: 'Scale the NAT gateway horizontally', correct: false, rationale: 'Scaling NAT adds cost and still sends private S3 traffic through an unnecessary hop.' },
        { id: 'public-subnet', label: 'Move application subnets to public subnets', correct: false, rationale: 'Public subnets expose instances to the internet and do not solve private S3 routing.' },
      ],
    },
    'identity-security': {
      id: 'aws-id-keys',
      prompt: 'How should CI/CD authenticate to AWS?',
      options: [
        { id: 'oidc', label: 'Use GitHub OIDC federation to assume a scoped IAM role', correct: true, rationale: 'OIDC issues short-lived credentials, removes stored access keys, and scopes permissions per repository and branch.' },
        { id: 'long-lived', label: 'Store an IAM user access key in repository secrets', correct: false, rationale: 'Long-lived keys leak easily and are hard to rotate, which is exactly what federation removes.' },
        { id: 'root', label: 'Use the account root credentials for deployments', correct: false, rationale: 'Root credentials bypass every guardrail and are never appropriate for automation.' },
      ],
    },
    operations: {
      id: 'aws-ops-cost',
      prompt: 'What is the first lever for steady-state AWS compute cost?',
      options: [
        { id: 'savings-plans', label: 'Cover predictable baseline usage with Compute Savings Plans', correct: true, rationale: 'Savings Plans discount the steady baseline while leaving burst capacity on on-demand or Spot.' },
        { id: 'delete-monitoring', label: 'Disable CloudWatch and tracing to cut spend', correct: false, rationale: 'Removing observability hides waste and outages, usually increasing total cost.' },
        { id: 'all-spot', label: 'Move every production workload to Spot immediately', correct: false, rationale: 'Spot is excellent for interruptible work but unsafe as the only capacity for stateful production services.' },
      ],
    },
  },
  azure: {
    architecture: {
      id: 'az-arch-zone',
      prompt: 'Which Azure pattern gives zone-redundant ingress and compute?',
      options: [
        { id: 'front-door-aks', label: 'Front Door in front of zone-redundant AKS and zone-redundant Azure SQL', correct: true, rationale: 'Front Door absorbs regional edge failures while zone-redundant AKS and SQL keep capacity and data available.' },
        { id: 'single-region-vm', label: 'A single-region VM scale set with one availability set', correct: false, rationale: 'One region and one availability set cannot survive a datacentre or zone failure.' },
        { id: 'traffic-manager-only', label: 'Traffic Manager alone without zone-redundant data', correct: false, rationale: 'DNS failover cannot fix a database that only exists in the failed zone.' },
      ],
    },
    migration: {
      id: 'az-mig-assess',
      prompt: 'What should happen before the first Azure Migrate cutover wave?',
      options: [
        { id: 'dependency-map', label: 'Discover dependencies and build a landing zone before moving workloads', correct: true, rationale: 'Dependency mapping prevents orphaned services, and a ready landing zone supplies identity, network, and policy on day one.' },
        { id: 'lift-first', label: 'Lift the largest database first and design governance later', correct: false, rationale: 'Moving the hardest workload before governance exists creates rework and security gaps.' },
        { id: 'manual-inventory', label: 'Rely on a spreadsheet inventory without traffic data', correct: false, rationale: 'A static inventory misses runtime dependencies and produces inaccurate sizing.' },
      ],
    },
    'landing-zone': {
      id: 'az-lz-groups',
      prompt: 'How should an Azure landing zone isolate production?',
      options: [
        { id: 'mg-subscriptions', label: 'Separate management groups and subscriptions per environment with Azure Policy', correct: true, rationale: 'Subscription boundaries limit blast radius and Policy enforces guardrails consistently across every workload.' },
        { id: 'one-sub', label: 'Run production and development in one subscription', correct: false, rationale: 'A shared subscription shares quotas and permissions, so a dev mistake can starve production.' },
        { id: 'resource-groups', label: 'Separate only by resource group inside one subscription', correct: false, rationale: 'Resource groups are not a security or quota boundary for production isolation.' },
      ],
    },
    networking: {
      id: 'az-net-hub',
      prompt: 'How do you connect many Azure VNets without full mesh peering?',
      options: [
        { id: 'hub-spoke', label: 'Hub-and-spoke VNets with Azure Firewall and Private Link in the hub', correct: true, rationale: 'A hub centralises inspection and shared services while spokes stay isolated and avoid N-squared peering.' },
        { id: 'full-mesh', label: 'Full mesh peering between every VNet', correct: false, rationale: 'Full mesh grows quadratically, is hard to govern, and spreads network reachability too widely.' },
        { id: 'public-endpoints', label: 'Expose services on public endpoints and restrict by IP', correct: false, rationale: 'Public endpoints enlarge the attack surface when Private Link is available.' },
      ],
    },
    'identity-security': {
      id: 'az-id-secrets',
      prompt: 'How should an AKS workload read a database password?',
      options: [
        { id: 'managed-identity-kv', label: 'Use a managed identity with Key Vault RBAC references', correct: true, rationale: 'Managed identity removes stored secrets, and Key Vault centralises rotation and audit.' },
        { id: 'env-secret', label: 'Put the password in a Kubernetes Secret manifest', correct: false, rationale: 'Base64 Secrets are not encryption and are easily copied into source control.' },
        { id: 'shared-sql-login', label: 'Share one SQL login across every service', correct: false, rationale: 'A shared credential removes accountability and makes rotation a coordinated outage.' },
      ],
    },
    operations: {
      id: 'az-ops-slo',
      prompt: 'What should drive Azure alerting for a customer-facing API?',
      options: [
        { id: 'slo-burn', label: 'SLO burn-rate alerts on availability and latency, plus dependency traces', correct: true, rationale: 'Burn-rate alerts page on user-visible error budget consumption instead of noisy resource thresholds.' },
        { id: 'cpu-alerts', label: 'Page on CPU above 70% for every VM', correct: false, rationale: 'CPU is a cause, not a symptom; paging on it creates fatigue without proving user impact.' },
        { id: 'daily-report', label: 'Send a daily email report with no paging', correct: false, rationale: 'A daily report cannot meet an availability SLO during an active incident.' },
      ],
    },
  },
  gcp: {
    architecture: {
      id: 'gcp-arch-global',
      prompt: 'Which GCP pattern gives global anycast ingress with regional failover?',
      options: [
        { id: 'global-lb', label: 'Global external load balancing with Cloud CDN and regional GKE backends', correct: true, rationale: 'A global anycast VIP routes users to the nearest healthy region and absorbs a regional failure.' },
        { id: 'regional-ip', label: 'A single regional external IP per environment', correct: false, rationale: 'A regional IP ties users to one region and fails with it.' },
        { id: 'dns-only', label: 'Cloud DNS round-robin without health checks', correct: false, rationale: 'Round-robin DNS keeps sending traffic to unhealthy backends during an outage.' },
      ],
    },
    migration: {
      id: 'gcp-mig-assess',
      prompt: 'What is the safest first step in a Google Cloud migration?',
      options: [
        { id: 'assess-landing', label: 'Assess with Migration Center and stand up the org/folder/project landing zone', correct: true, rationale: 'Assessment sizes the estate, and the landing zone provides identity, network, and policy before the first workload lands.' },
        { id: 'copy-vms', label: 'Copy VMs first and design the resource hierarchy afterwards', correct: false, rationale: 'Retrofitting hierarchy and policy after migration causes rework and leaves early workloads ungoverned.' },
        { id: 'single-project', label: 'Put every migrated workload in the default project', correct: false, rationale: 'A single project mixes quotas, IAM, and billing, which makes isolation impossible.' },
      ],
    },
    'landing-zone': {
      id: 'gcp-lz-folders',
      prompt: 'How should projects be organised in a Google Cloud landing zone?',
      options: [
        { id: 'org-folders', label: 'Organisation → environment folders → projects, with Shared VPC', correct: true, rationale: 'Folders apply IAM and org policy hierarchically, and Shared VPC centralises network control.' },
        { id: 'flat-projects', label: 'A flat set of projects with no folders', correct: false, rationale: 'Flat projects force per-project policy duplication and drift as the estate grows.' },
        { id: 'one-project', label: 'One shared project for all environments', correct: false, rationale: 'A shared project removes environment isolation and makes least-privilege IAM impractical.' },
      ],
    },
    networking: {
      id: 'gcp-net-shared',
      prompt: 'How do you give many projects private connectivity without duplicating VPCs?',
      options: [
        { id: 'shared-vpc', label: 'Shared VPC host project with service projects attached', correct: true, rationale: 'Shared VPC centralises subnets, firewall, and hybrid links while service teams keep their own projects.' },
        { id: 'vpc-peering', label: 'Full VPC peering between every project', correct: false, rationale: 'Peering mesh grows quadratically and has non-transitive routing limits.' },
        { id: 'public-ips', label: 'Give every workload a public IP and filter by firewall tag', correct: false, rationale: 'Public IPs enlarge the attack surface and bypass private connectivity controls.' },
      ],
    },
    'identity-security': {
      id: 'gcp-id-keys',
      prompt: 'How should GKE workloads authenticate to Google Cloud APIs?',
      options: [
        { id: 'workload-identity', label: 'Workload Identity Federation bound to Kubernetes service accounts', correct: true, rationale: 'Workload Identity issues short-lived tokens per pod and removes exported service-account keys.' },
        { id: 'json-key', label: 'Mount a downloaded service-account JSON key', correct: false, rationale: 'JSON keys are long-lived, hard to rotate, and a common source of cloud breaches.' },
        { id: 'node-sa', label: 'Give every node the Editor service account', correct: false, rationale: 'A broad node identity lets any pod inherit far more permission than it needs.' },
      ],
    },
    operations: {
      id: 'gcp-ops-cost',
      prompt: 'How do you attribute Google Cloud spend to teams?',
      options: [
        { id: 'labels-bq', label: 'Enforce labels and export billing to BigQuery for unit-cost dashboards', correct: true, rationale: 'Labels map spend to owners, and BigQuery supports per-service unit economics rather than a single bill.' },
        { id: 'one-bill', label: 'Review the monthly invoice as one total', correct: false, rationale: 'A single total hides which team or service drives cost, so nobody can act on it.' },
        { id: 'no-labels', label: 'Rely on project names alone without labels', correct: false, rationale: 'Project names are inconsistent and cannot express team, environment, and cost centre together.' },
      ],
    },
  },
}

const FRAMEWORK: Record<CloudProviderId, { design: string; migration: string; landingZone: string }> = {
  aws: { design: 'AWS Well-Architected Framework', migration: 'AWS Migration Acceleration Program (MAP) + 7Rs', landingZone: 'AWS Control Tower + Organizations' },
  azure: { design: 'Azure Well-Architected Framework', migration: 'Microsoft Cloud Adoption Framework + Azure Migrate', landingZone: 'Azure Landing Zone (Management Groups + Policy)' },
  gcp: { design: 'Google Cloud Architecture Framework', migration: 'Google Cloud Migration Center', landingZone: 'Google Cloud Organization + Folders + Shared VPC' },
}

export const CLOUD_PROVIDERS: CloudProviderSpec[] = BASE_CLOUD_PROVIDERS.map(provider => ({
  ...provider,
  design: { ...provider.design, framework: FRAMEWORK[provider.id].design },
  migration: { ...provider.migration, methodology: FRAMEWORK[provider.id].migration },
  landingZone: {
    ...provider.landingZone,
    framework: FRAMEWORK[provider.id].landingZone,
    hierarchy: provider.landingZone.accountHierarchy,
  },
  stages: provider.stages.map(stage => ({
    ...stage,
    services: STAGE_SERVICES[provider.id][stage.id],
    decisions: [DECISION[provider.id][stage.id]],
  })),
}))
