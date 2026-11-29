import type { Block, Chapter, Guide } from './types'

const p = (text: string): Block => ({ kind: 'p', text })
const key = (text: string): Block => ({ kind: 'key', text })
const myth = (m: string, truth: string): Block => ({ kind: 'myth', myth: m, truth })
const formula = (title: string, expr: string, example: string): Block => ({ kind: 'formula', title, expr, example })
const table = (caption: string, head: string[], rows: string[][]): Block => ({ kind: 'table', caption, head, rows })
const quiz = (question: string, options: string[], answer: number, explain: string): Block => ({ kind: 'quiz', question, options, answer, explain })
const faq = (q: string, a: string): Block => ({ kind: 'faq', q, a })
const terms = (items: [string, string][]): Block => ({ kind: 'terms', items: items.map(([term, def]) => ({ term, def })) })
const steps = (items: string[]): Block => ({ kind: 'steps', items })
const ch = (id: string, tag: string, title: string, summary: string, blocks: Block[]): Chapter => ({ id, tag, title, summary, blocks })

const k8sArchitecture: Guide = {
  slug: 'kubernetes-cluster-architecture',
  track: 'cloud',
  group: 'Containers & Orchestration',
  tier: 'Foundations',
  section: 'Section 28',
  title: 'Kubernetes Cluster Architecture',
  intro: 'Kubernetes is the operating system of modern cloud platforms. Understanding the control plane (API server, etcd, scheduler, controller manager) and data plane (kubelet, kube-proxy, CRI) is essential for platform engineering.',
  outcome: 'You will design multi-AZ Kubernetes clusters, size control planes and node pools, configure HPA/VPA autoscaling, and isolate workloads with namespaces and network policies.',
  labIds: [],
  chapters: [
    ch('k8s-control-plane', 'Control Plane', 'Control plane & etcd', 'Where cluster state lives.', [
      p('API Server (kube-apiserver): the sole front door to cluster state; validates, authenticates, and persists objects to etcd. etcd: Raft-backed key-value store (3 or 5 nodes for quorum). Scheduler: binds Pending pods to nodes using resource requests, affinity, and topology spread.'),
      key('Never expose etcd directly. All cluster mutations flow through kube-apiserver with RBAC and admission webhooks.'),
    ]),
    ch('k8s-data-plane', 'Data Plane', 'Worker nodes & CNI networking', 'How pods actually run.', [
      p('kubelet runs on each node, watches API server for bound pods, and invokes the container runtime (containerd) via CRI. CNI plugins (Cilium, Calico) assign pod IPs and enforce L3/L4/L7 NetworkPolicies.'),
      table('Autoscaling layers', ['Layer', 'Component', 'Scales what'], [
        ['Pod replicas', 'HPA / KEDA', 'Pod count from CPU, memory, or queue depth'],
        ['Pod resources', 'VPA', 'CPU/memory requests & limits'],
        ['Node count', 'Cluster Autoscaler / Karpenter', 'EC2/GCE/VM nodes for unschedulable pods'],
      ]),
    ]),
    ch('k8s-resilience', 'Resilience', 'Production cluster hardening', 'Surviving node and AZ failures.', [
      steps(['Run managed control plane (EKS/AKS/GKE) across 3 AZs', 'Configure PodDisruptionBudgets (PDB) for all critical services', 'Use topologySpreadConstraints across zones and nodes', 'Enforce requests/limits via LimitRange and ResourceQuota']),
      quiz('Why should etcd always have an odd number of nodes (3 or 5)?', ['Even numbers are unsupported by TLS', 'Raft quorum requires (N/2)+1 nodes; 4 nodes tolerates only 1 failure just like 3', 'Kubernetes hardcodes 3 nodes', 'Even numbers double network traffic'], 1, 'With 4 nodes, quorum is 3, tolerating only 1 failure—same as 3 nodes, while costing more.'),
    ]),
  ],
}

const iacTerraform: Guide = {
  slug: 'iac-terraform-state',
  track: 'cloud',
  group: 'Infrastructure as Code',
  tier: 'Foundations',
  section: 'Section 28',
  title: 'Infrastructure as Code & Terraform',
  intro: 'Infrastructure as Code (IaC) turns cloud environments into versioned, peer-reviewed, repeatable artifacts. Terraform state management, module composition, and drift detection are core platform skills.',
  outcome: 'You will structure remote state backends with locking, design composable Terraform modules, and automate plan/apply pipelines with drift detection.',
  labIds: [],
  chapters: [
    ch('tf-state', 'State', 'Remote state & locking', 'Preventing concurrent corruption.', [
      p('Terraform stores the mapping between HCL resources and real cloud IDs in a state file. Never store state in git or on a laptop—it contains sensitive outputs and risks concurrent overwrites.'),
      p('Production pattern: S3 / GCS / Azure Blob backend with encryption at rest, versioning enabled, and state locking (DynamoDB or native GCS/S3 lockfile).'),
      key('Split state by blast radius: separate state files for networking, landing zone IAM, shared data, and per-service compute.'),
    ]),
    ch('tf-modules', 'Modules', 'Composable modules & drift detection', 'Keep environments DRY.', [
      p('Root modules per environment (dev, staging, prod) call versioned child modules (vpc, eks, rds). Pin module versions with semantic tags so dev changes never accidentally mutate prod.'),
      steps(['PR triggers terraform fmt, validate, tflint, and tfsec/checkov', 'CI posts terraform plan diff on the PR for peer review', 'Merge to main triggers terraform apply with OIDC short-lived credentials', 'Scheduled drift-detection job runs terraform plan daily and alerts on out-of-band console edits']),
    ]),
    ch('tf-drift', 'Drift', 'Handling Terraform drift', 'When someone clicks in the console.', [
      myth('Terraform prevents manual console changes', 'Terraform only detects drift when you run plan/refresh. Prevent drift with read-only console IAM for humans and break-glass roles.'),
      faq('How do you recover from accidental resource deletion in state?', 'Use terraform import or import blocks to re-attach existing cloud resources without recreating them.'),
    ]),
  ],
}

const gitopsCicd: Guide = {
  slug: 'gitops-cicd-pipelines',
  track: 'cloud',
  group: 'Delivery & Platform',
  tier: 'Advanced',
  section: 'Section 29',
  title: 'GitOps & CI/CD Pipelines',
  intro: 'GitOps uses Git as the single source of truth for declarative infrastructure and application state. Pull-based controllers (ArgoCD, Flux) continuously reconcile cluster state with Git.',
  outcome: 'You will design secure CI/CD pipelines with OIDC keyless auth, signed container artifacts, and pull-based GitOps reconciliation.',
  labIds: [],
  chapters: [
    ch('gitops-push-pull', 'Pull vs Push', 'Push CI vs Pull GitOps', 'Why pull wins for Kubernetes.', [
      table('Deployment models', ['Dimension', 'Push CI (kubectl in CI)', 'Pull GitOps (ArgoCD/Flux)'], [
        ['Credentials', 'CI holds cluster admin credentials', 'Controller runs inside cluster; no external cluster creds'],
        ['Drift correction', 'Only on next CI run', 'Continuous reconciliation every few minutes'],
        ['Auditability', 'CI logs', 'Git commit history + controller sync status'],
      ]),
    ]),
    ch('gitops-supply-chain', 'Supply Chain', 'Artifact signing & progressive delivery', 'From commit to canary.', [
      steps(['CI builds immutable container image tagged by Git SHA (never :latest)', 'Sign image with Cosign/Sigstore and generate SBOM', 'CI opens PR updating image tag in environment GitOps repo', 'Argo Rollouts shifts traffic 5% -> 25% -> 100% while checking Prometheus error rates']),
      key('Separate application source repos from environment config repos to avoid infinite CI loops and tighten blast radius.'),
    ]),
  ],
}

const sloSreBudgets: Guide = {
  slug: 'slo-sre-error-budgets',
  track: 'cloud',
  group: 'Reliability & SRE',
  tier: 'Advanced',
  section: 'Section 29',
  title: 'SLOs, SRE & Error Budgets',
  intro: 'Service Level Objectives (SLOs) align engineering velocity with user-perceived reliability. Error budgets turn reliability debates into quantitative release gates.',
  outcome: 'You will define SLIs and SLOs, compute error budgets, and configure multi-window burn-rate alerts.',
  labIds: [],
  chapters: [
    ch('sre-slis', 'SLI & SLO', 'SLIs, SLOs, and SLAs', 'Measure what users feel.', [
      terms([
        ['SLI', 'Quantitative indicator of service health (e.g., % of requests < 300 ms and non-5xx)'],
        ['SLO', 'Target reliability over a rolling window (e.g., 99.9% over 28 days)'],
        ['Error Budget', '100% - SLO (0.1% of 28 days = 40.3 minutes of allowed downtime)'],
        ['SLA', 'External legal contract with financial penalties; always looser than internal SLO'],
      ]),
      formula('Error budget minutes (28d)', 'budget = (1 - SLO) × 28 × 24 × 60', '99.9% -> 40.32 min; 99.99% -> 4.03 min'),
    ]),
    ch('sre-burn', 'Burn Rate', 'Multi-window burn-rate alerting', 'Alert on fast budget consumption, not noisy blips.', [
      p('A 14.4× burn rate consumes 2% of the monthly error budget in 1 hour. Multi-window alerting (e.g. 1h AND 5m both exceeding burn rate) avoids paging on brief transient spikes while catching real outages fast.'),
      key('When the error budget hits zero, freeze feature launches and focus 100% on reliability and automation until budget recovers.'),
    ]),
  ],
}

const incidentResponse: Guide = {
  slug: 'incident-response-oncall',
  track: 'cloud',
  group: 'Reliability & SRE',
  tier: 'Advanced',
  section: 'Section 29',
  title: 'Incident Response & Postmortems',
  intro: 'Outages are inevitable in complex distributed systems. Structured incident command, clear communication, and blameless postmortems turn incidents into permanent reliability gains.',
  outcome: 'You will run an ICS-style incident command structure, execute mitigation-first triage, and write actionable blameless postmortems.',
  labIds: [],
  chapters: [
    ch('inc-roles', 'Command', 'Incident Command System (ICS)', 'Clear roles under pressure.', [
      table('Incident roles', ['Role', 'Responsibility'], [
        ['Incident Commander (IC)', 'Coordinates response, delegates tasks, owns severity & escalation'],
        ['Communications Lead', 'Updates status page, stakeholders, and customer support'],
        ['Operations / Scribe', 'Executes mitigations (rollback, failover) and logs timeline'],
      ]),
      key('Mitigate first (rollback, feature-flag off, traffic shift), investigate root cause second.'),
    ]),
    ch('inc-postmortem', 'Postmortem', 'Blameless postmortems', 'Fix systems, not people.', [
      steps(['Document exact UTC timeline from trigger to detection, mitigation, and resolution', 'Quantify customer impact (duration, % requests failed, SLO budget burned)', 'Identify contributing factors via 5-Whys without blaming individuals', 'Create tracked, time-bound action items (automated tests, guardrails, alerts)']),
    ]),
  ],
}

const multiRegionDR: Guide = {
  slug: 'multi-region-disaster-recovery',
  track: 'cloud',
  group: 'Reliability & SRE',
  tier: 'Expert',
  section: 'Section 30',
  title: 'Multi-Region & Disaster Recovery',
  intro: 'Regional cloud outages happen. Designing for RPO and RTO across regions determines whether your business survives an entire region going dark.',
  outcome: 'You will compare Backup/Restore, Pilot Light, Warm Standby, and Active-Active architectures and design safe DNS/data failover.',
  labIds: [],
  chapters: [
    ch('dr-tiers', 'DR Tiers', 'RPO, RTO, and the 4 DR patterns', 'Cost vs recovery speed.', [
      table('DR patterns', ['Pattern', 'RPO', 'RTO', 'Relative Cost'], [
        ['Backup & Restore', 'Hours', 'Hours', '$'],
        ['Pilot Light', 'Minutes', '10–30 min', '$$'],
        ['Warm Standby', 'Seconds–Minutes', 'Minutes', '$$$'],
        ['Multi-Region Active-Active', 'Near-zero', 'Seconds', '$$$$'],
      ]),
      myth('Active-Active is always better', 'Active-Active multiplies data consistency complexity and cost. Most workloads only need Warm Standby with automated game-day tested failover.'),
    ]),
    ch('dr-gamedays', 'Game Days', 'Testing failover before disaster', 'Untested DR is broken DR.', [
      steps(['Avoid split-brain by fencing old primary before promoting replica', 'Lower DNS TTLs (30–60s) or use Global Accelerator / Anycast', 'Run quarterly chaos game days failing over real staging/prod traffic']),
    ]),
  ],
}

const cloudObservability: Guide = {
  slug: 'cloud-observability-stack',
  track: 'cloud',
  group: 'Observability & FinOps',
  tier: 'Foundations',
  section: 'Section 30',
  title: 'Cloud Observability & Telemetry',
  intro: 'Metrics, logs, and traces form the three pillars of observability. Standardising on OpenTelemetry avoids vendor lock-in while correlating infrastructure and application signals.',
  outcome: 'You will design a scalable telemetry pipeline with Prometheus/Mimir, Loki/OpenSearch, Tempo/Jaeger, and OpenTelemetry Collectors.',
  labIds: [],
  chapters: [
    ch('obs-pillars', 'Three Pillars', 'Metrics, logs, and traces', 'Choosing the right signal.', [
      table('Telemetry pillars', ['Signal', 'Strength', 'Cardinality trap'], [
        ['Metrics', 'Cheap aggregation, alerting, dashboards', 'Never put user_id or request_id in metric labels'],
        ['Logs', 'Rich event context & debugging details', 'Unstructured verbose debug logs explode ingest bills'],
        ['Traces', 'End-to-end latency breakdown across services', 'Use tail-based sampling to keep 100% of errors/slow traces'],
      ]),
    ]),
    ch('obs-otel', 'OTel Pipeline', 'OpenTelemetry Collector architecture', 'Decouple apps from vendors.', [
      p('Run OTel Collector as a DaemonSet/sidecar agent forwarding to a gateway pool that scrubs PII, samples traces, and exports to your backend.'),
    ]),
  ],
}

const finopsCost: Guide = {
  slug: 'finops-cloud-cost-engineering',
  track: 'cloud',
  group: 'Observability & FinOps',
  tier: 'Advanced',
  section: 'Section 30',
  title: 'FinOps & Cloud Cost Engineering',
  intro: 'Cloud bills grow silently through idle compute, cross-AZ egress, and unattached storage. FinOps brings unit economics, tagging governance, and automated rightsizing.',
  outcome: 'You will implement cost allocation tags, commitment strategies (Savings Plans/RIs/CUDs), Spot compute, and egress optimisation.',
  labIds: [],
  chapters: [
    ch('finops-levers', 'Levers', 'The 5 FinOps levers', 'Where cloud savings actually come from.', [
      table('Cost levers', ['Lever', 'Typical savings', 'Mechanism'], [
        ['Rightsizing & autoscaling', '20–35%', 'Match instance family/size to p95 utilisation'],
        ['Commitments (RI / Savings Plans / CUD)', '30–60%', '1–3 yr steady-state baseline commitments'],
        ['Spot / Preemptible', '60–85%', 'Stateless batch, CI runners, fault-tolerant workers'],
        ['Storage tiering', '40–70%', 'Lifecycle policies to IA / Glacier / Archive'],
        ['Network egress / NAT', '15–40%', 'VPC endpoints, same-AZ affinity, CDN caching'],
      ]),
      key('Always enforce mandatory cost-allocation tags (team, env, service) via IaC policy checks before deploy.'),
    ]),
  ],
}

const awsArchitecture: Guide = {
  slug: 'aws-cloud-architecture',
  track: 'cloud',
  group: 'AWS Cloud Engineering',
  tier: 'Foundations',
  section: 'Section 31',
  title: 'AWS Well-Architected & Core Design',
  intro: 'AWS architecture centres on VPC isolation, multi-AZ resilience, IAM least privilege, and managed primitives (ALB, EKS/ECS, RDS/Aurora, DynamoDB, SQS/SNS, CloudFront).',
  outcome: 'You will design production AWS topologies aligned to the 6 Well-Architected Pillars across VPCs, Transit Gateway, and managed data services.',
  labIds: [],
  chapters: [
    ch('aws-pillars', 'Well-Architected', 'AWS Well-Architected 6 Pillars', 'Operational Excellence to Sustainability.', [
      p('Design workloads around Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimisation, and Sustainability. Place compute in private subnets across 3 AZs behind an ALB + CloudFront.'),
    ]),
    ch('aws-net', 'Networking', 'VPC, PrivateLink & Transit Gateway', 'Zero-public-IP backends.', [
      p('Use VPC Gateway/Interface Endpoints for S3, DynamoDB, and Secrets Manager so traffic stays on the AWS backbone without paying NAT Gateway per-GB charges.'),
    ]),
  ],
}

const awsMigrationLandingZone: Guide = {
  slug: 'aws-migration-landing-zone',
  track: 'cloud',
  group: 'AWS Cloud Engineering',
  tier: 'Advanced',
  section: 'Section 31',
  title: 'AWS Migration & Control Tower Landing Zone',
  intro: 'Enterprise AWS adoption starts with a multi-account Landing Zone (AWS Organizations + Control Tower) and structured 7Rs migration waves (MGN, DMS, Snowball).',
  outcome: 'You will structure AWS Organizations OUs, SCP guardrails, IAM Identity Center, and execute 7Rs migration waves.',
  labIds: [],
  chapters: [
    ch('aws-lz', 'Landing Zone', 'AWS Control Tower & OU structure', 'Account isolation as a security boundary.', [
      steps(['Management account (billing/Org only—no workloads)', 'Security OU: Log Archive + Security Tooling (GuardDuty, Security Hub)', 'Infrastructure OU: Shared Network (Transit Gateway, DNS)', 'Workloads OU: separate Prod and Non-Prod accounts per team', 'Enforce Service Control Policies (SCPs) blocking root usage and unapproved regions']),
    ]),
    ch('aws-7rs', 'Migration', 'AWS 7Rs Migration & DMS/MGN', 'Assess, Mobilise, Migrate & Modernise.', [
      table('AWS 7Rs', ['Strategy', 'AWS Tooling', 'Use case'], [
        ['Rehost (Lift & Shift)', 'AWS MGN (Application Migration Service)', 'Fast data-center exit'],
        ['Replatform', 'RDS, Elastic Beanstalk, ECS', 'Managed DB/runtime without full rewrite'],
        ['Refactor', 'Lambda, DynamoDB, EKS', 'Cloud-native elasticity'],
      ]),
    ]),
  ],
}

const azureArchitecture: Guide = {
  slug: 'azure-cloud-architecture',
  track: 'cloud',
  group: 'Azure Cloud Engineering',
  tier: 'Foundations',
  section: 'Section 32',
  title: 'Azure Well-Architected & Core Design',
  intro: 'Azure architectures leverage Resource Groups, Virtual Networks (VNet), Azure Front Door, Application Gateway, AKS, Azure SQL, and Cosmos DB for global scale.',
  outcome: 'You will design resilient Azure hub-spoke topologies using Private Link and Availability Zones.',
  labIds: [],
  chapters: [
    ch('az-core', 'Core Design', 'Azure Hub-Spoke & Availability Zones', 'Enterprise Azure topology.', [
      p('Central Hub VNet hosts Azure Firewall, Bastion, and ExpressRoute/VPN Gateway. Spoke VNets host AKS/App Service workloads peered to Hub with Private Endpoints to Azure SQL and Storage.'),
    ]),
  ],
}

const azureMigrationLandingZone: Guide = {
  slug: 'azure-migration-landing-zone',
  track: 'cloud',
  group: 'Azure Cloud Engineering',
  tier: 'Advanced',
  section: 'Section 32',
  title: 'Azure CAF Migration & Landing Zone',
  intro: 'The Microsoft Cloud Adoption Framework (CAF) defines Azure Landing Zones using Management Groups, Azure Policy, Subscription Democratisation, and Azure Migrate.',
  outcome: 'You will design Azure Management Group hierarchies, Azure Policy guardrails, and Azure Migrate + DMS cutover waves.',
  labIds: [],
  chapters: [
    ch('az-lz', 'Landing Zone', 'Azure Management Groups & Subscriptions', 'Governance at scale.', [
      steps(['Tenant Root -> Platform (Identity, Management, Connectivity) & Landing Zones (Corp, Online)', 'Assign Azure Policy initiatives (allowed locations, enforce HTTPS, require tags)', 'Use Dedicated Subscriptions as scale & billing boundaries']),
    ]),
    ch('az-mig', 'Migration', 'Azure Migrate & Database Migration Service', 'Discovery to cutover.', [
      p('Run Azure Migrate appliance for dependency mapping and right-sizing, replicate Hyper-V/VMware VMs via Azure Site Recovery/Migrate, and use Azure DMS for near-zero-downtime SQL cutovers.'),
    ]),
  ],
}

const gcpArchitecture: Guide = {
  slug: 'gcp-cloud-architecture',
  track: 'cloud',
  group: 'Google Cloud Engineering',
  tier: 'Foundations',
  section: 'Section 33',
  title: 'Google Cloud Architecture Framework',
  intro: 'GCP stands out with global VPC networks, Anycast Cloud Load Balancing, GKE Autopilot, Cloud Run, Spanner, and BigQuery.',
  outcome: 'You will design global GCP architectures leveraging global HTTP(S) load balancing, Shared VPC, GKE, and globally consistent data stores.',
  labIds: [],
  chapters: [
    ch('gcp-net', 'Global VPC', 'Global VPC & Anycast Load Balancing', 'One VPC spans all regions.', [
      p('Unlike AWS/Azure regional VPCs, a GCP VPC is global while subnets are regional. A single External Application Load Balancer uses Google Anycast IPs to route users to the closest healthy GKE/Cloud Run backend.'),
    ]),
    ch('gcp-data', 'Data & Compute', 'GKE, Cloud Run, Spanner & BigQuery', 'Managed global primitives.', [
      p('Use Cloud Run for stateless HTTP containers, GKE Autopilot for Kubernetes workloads, Cloud SQL for regional Postgres, and Cloud Spanner for global external consistency.'),
    ]),
  ],
}

const gcpMigrationLandingZone: Guide = {
  slug: 'gcp-migration-landing-zone',
  track: 'cloud',
  group: 'Google Cloud Engineering',
  tier: 'Advanced',
  section: 'Section 33',
  title: 'GCP Migration & Enterprise Landing Zone',
  intro: 'A GCP Landing Zone organises Organization -> Folders -> Projects with Shared VPCs, Organization Policies, VPC Service Controls, and Migrate to Virtual Machines / DMS.',
  outcome: 'You will structure GCP Org/Folder/Project hierarchies, Shared VPC host/service projects, VPC-SC perimeters, and GCP migration waves.',
  labIds: [],
  chapters: [
    ch('gcp-lz', 'Landing Zone', 'Organization, Folders, Projects & Shared VPC', 'Clean blast-radius boundaries.', [
      steps(['Organization node linked to Cloud Identity / Google Workspace', 'Folders for Bootstrap, Common/Shared, Prod, Non-Prod', 'Host Project owns Shared VPC subnets; Service Projects attach compute', 'VPC Service Controls create data-exfiltration perimeters around BigQuery & GCS']),
    ]),
    ch('gcp-mig', 'Migration', 'Migrate to Virtual Machines & DMS', 'Moving workloads onto GCP.', [
      p('Use Migrate to Virtual Machines for VM streaming replication, Migrate to Containers for modernising legacy VMs onto GKE/Cloud Run, and Database Migration Service for PostgreSQL/MySQL/Oracle migrations.'),
    ]),
  ],
}

export const cloudZeroTrust: Guide = {
  slug: 'cloud-zero-trust-security',
  track: 'security',
  group: 'Cloud & Platform Security',
  tier: 'Advanced',
  section: 'Security 06',
  title: 'Cloud Zero-Trust Security & IAM',
  intro: 'Zero trust is an architecture approach that removes implicit trust based on network location. This guide covers identity, resource authorization, workload boundaries, data protection, policy enforcement, and evidence across cloud and platform systems.',
  outcome: 'You will map cloud trust boundaries, replace long-lived credentials where feasible, apply least privilege, design layered workload controls, and verify prevention, detection, and recovery with evidence.',
  labIds: ['CLD0012'],
  references: [
    { label: 'NIST Zero Trust Architecture (SP 800-207)', url: 'https://csrc.nist.gov/pubs/sp/800/207/final' },
    { label: 'CIS Benchmarks', url: 'https://www.cisecurity.org/cis-benchmarks' },
    { label: 'CISA Secure by Design', url: 'https://www.cisa.gov/securebydesign' },
    { label: 'Kubernetes security concepts', url: 'https://kubernetes.io/docs/concepts/security/' },
  ],
  chapters: [
    ch('zt-identity', 'Workload Identity', 'Short-lived credentials & OIDC federation', 'Kill static access keys.', [
      p('Replace long-lived IAM keys with OIDC federation: GitHub Actions -> AWS STS / Azure Entra / GCP Workload Identity Federation; Kubernetes pods -> IRSA / GKE Workload Identity.'),
      key('Prefer short-lived, workload-bound identity over unmanaged static credentials where the platform supports it; document exceptions and test revocation.'),
    ]),
    ch('zt-policy', 'Policy as Code', 'Policy as code, exceptions and drift', 'Prevent unsafe configurations and detect control failure.', [
      p('Use organization guardrails for invariants, admission policies for workload configuration, and CI checks for planned infrastructure changes. Test both compliant and violating examples before enforcement, roll out progressively, and define an owner and expiry for exceptions. A clean plan or scan is not proof of deployed runtime state.'),
      steps(['Write each policy as a threat-linked, testable requirement.', 'Test allow, deny, exception and bypass cases.', 'Bind policy evaluation to the exact artifact or deployment target.', 'Detect drift and policy disablement after deployment.', 'Review false positives, exceptions and owners on a defined schedule.'])
    ]),
    ch('zt-data', 'Data Protection', 'Protect data and key lifecycle', 'Encryption protects selected paths; identity controls who may use them.', [
      p('Classify data and map collection, processing, copies, caches, backups, exports and deletion. Use transport and storage encryption with managed key controls appropriate to the threat. Separate key administration from data access where practical, audit key use, plan rotation and recovery, and test that revocation has the intended effect.'),
      myth('Encryption means only authorized users can read the data', 'Encryption can protect data at rest or in transit, but an authorized or compromised service may still decrypt and disclose it. Enforce access at the data and application boundaries too.')
    ]),
    ch('zt-network', 'Network', 'Segment workloads and control egress', 'Use network policy as a layer, not as identity.', [
      p('Separate ingress, management, application, data and control-plane paths according to risk. Allow only required connections, restrict outbound destinations for sensitive workloads, and inspect DNS and proxy paths. Validate effective routes, service mesh policy, cloud firewall rules and exceptions. Private subnets reduce exposure but do not prove that callers or workloads are trusted.'),
      faq('Does a service mesh make a platform zero trust?', 'No. It can support authenticated service communication and policy enforcement, but identity lifecycle, resource authorization, endpoints, operations and recovery still need design and evidence.')
    ]),
    ch('zt-workload', 'Workloads', 'Secure containers and Kubernetes workloads', 'Reduce workload authority and isolate failure domains.', [
      table('Workload review', ['Area', 'Design questions'], [
        ['Identity', 'Does each workload use a distinct, short-lived identity with only required permissions?'],
        ['Pod security', 'Are privileged mode, host namespaces, host mounts and unnecessary capabilities denied?'],
        ['Network', 'Are ingress and egress paths explicit and tested?'],
        ['Supply chain', 'Are image sources, digests, signatures or provenance verified according to policy?'],
        ['Runtime', 'Are resource limits, patching, detection and containment owned?'],
      ]),
      p('Apply admission controls and runtime monitoring as complementary safeguards. Test the effective settings in a deployed workload; chart values and policy definitions alone do not prove enforcement.')
    ]),
    ch('zt-evidence', 'Verification', 'Prove the control path and rehearse recovery', 'A secure design needs negative tests and a response plan.', [
      steps(['Draw the human, workload, CI and cloud-provider identities.', 'Trace a normal request and an unauthorized request through every policy decision.', 'Test key rotation, credential revocation, policy rollback and audit retention.', 'Exercise a compromised workload scenario with containment and evidence preservation.', 'Record scope, assumptions, owner, tested version, results and residual risk.']),
      key('The simulator awards points for visible architecture structure. It cannot prove IAM policy semantics, provider configuration, Kubernetes enforcement, or runtime security.'),
      quiz('A cluster is healthy, but a workload token may be compromised. What should happen first?', ['Wait for an availability alert', 'Contain or revoke the affected identity, preserve evidence and verify the remaining access path', 'Rotate every key without coordinating workload impact'], 1, 'Contain the suspected authority with a scoped plan, preserve useful evidence, and confirm that revocation took effect.')
    ]),
  ],
}

export const GUIDES_CLOUD: Guide[] = [
  k8sArchitecture,
  iacTerraform,
  gitopsCicd,
  sloSreBudgets,
  incidentResponse,
  multiRegionDR,
  cloudObservability,
  finopsCost,
  awsArchitecture,
  awsMigrationLandingZone,
  azureArchitecture,
  azureMigrationLandingZone,
  gcpArchitecture,
  gcpMigrationLandingZone,
]
