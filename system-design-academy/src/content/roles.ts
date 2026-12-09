import type { RoleRoadmap } from './types'

export const ROLES: RoleRoadmap[] = [
  {
    id: 'swe',
    name: 'Software Engineer',
    family: 'engineering',
    whoFor: 'Backend, full-stack, and product engineers building reliable web services from first principles.',
    prerequisites: ['HTTP & REST basics', 'Basic SQL', 'Single-process application architecture'],
    estimatedHours: 28,
    availability: 'available',
    sections: [
      {
        title: 'Compute, Load Balancing & Session State',
        guideSlugs: ['servers-compute', 'load-balancing', 'app-state-sessions'],
        problemIds: ['SSA0001', 'SSA0002', 'SSA0003', 'SSA0004', 'SSA0041', 'SSA0042', 'SSA0043', 'SSA0044', 'SSA0045', 'SSA0046'],
      },
      {
        title: 'Storage, Caching & Async Queues',
        guideSlugs: ['relational-databases', 'caching', 'queues'],
        problemIds: ['SSA0005', 'SSA0006', 'SSA0007', 'SSA0008', 'SSA0021', 'SSA0022', 'SSA0023', 'SSA0024', 'SSA0029', 'SSA0030', 'SSA0031', 'SSA0032'],
      },
    ],
  },
  {
    id: 'senior-swe',
    name: 'Senior Software Engineer',
    family: 'engineering',
    whoFor: 'Mid-to-senior engineers designing distributed systems, data partitioning, and high-availability APIs.',
    prerequisites: ['Production backend experience', 'SQL indexing & transactions', 'Caching & message queues'],
    estimatedHours: 40,
    availability: 'available',
    sections: [
      {
        title: 'Scaling Data & Distributed Guarantees',
        guideSlugs: ['db-scaling-replication', 'partitioning-sharding', 'consistency'],
        problemIds: ['SSA0009', 'SSA0010', 'SSA0011', 'SSA0012', 'SSA0013', 'SSA0014', 'SSA0015', 'SSA0016', 'SSA0057', 'SSA0058', 'SSA0059', 'SSA0060'],
      },
      {
        title: 'Events, Microservices & Resilience',
        guideSlugs: ['pubsub-events', 'idempotency-ordering', 'microservices', 'reliability-patterns', 'expert-interview-playbook'],
        problemIds: ['SSA0033', 'SSA0034', 'SSA0037', 'SSA0040', 'SSA0053', 'SSA0054', 'SSA0061', 'SSA0062', 'SSA0081', 'SSA0082', 'SSA0083', 'SSA0090', 'SSA0092'],
      },
    ],
  },
  {
    id: 'backend-engineer',
    name: 'Backend & Distributed Systems Engineer',
    family: 'engineering',
    whoFor: 'Engineers focused on throughput, storage engines, event streams, and fault-tolerant APIs.',
    prerequisites: ['Data structures & networking', 'Relational DB internals'],
    estimatedHours: 36,
    availability: 'available',
    sections: [
      {
        title: 'Storage & Partitioning Internals',
        guideSlugs: ['relational-databases', 'partitioning-sharding', 'caching'],
        problemIds: ['SSA0005', 'SSA0006', 'SSA0009', 'SSA0013', 'SSA0014', 'SSA0021', 'SSA0022', 'SSA0024'],
      },
      {
        title: 'Communication, Idempotency & Streams',
        guideSlugs: ['queues', 'idempotency-ordering', 'apis-communication', 'consistency'],
        problemIds: ['SSA0037', 'SSA0038', 'SSA0039', 'SSA0040', 'SSA0049', 'SSA0050', 'SSA0051', 'SSA0052', 'SSA0081', 'SSA0083', 'SSA0103', 'SSA0105'],
      },
    ],
  },
  {
    id: 'staff-architect',
    name: 'Staff / Principal Architect',
    family: 'architecture',
    whoFor: 'Staff+ engineers leading cross-org architecture reviews, multi-region designs, and cost/reliability trade-offs.',
    prerequisites: ['Senior distributed systems design', 'Production incident leadership'],
    estimatedHours: 45,
    availability: 'available',
    sections: [
      {
        title: 'System Boundaries, Reliability & FinOps',
        guideSlugs: ['microservices', 'consistency', 'reliability-patterns', 'cost-optimization', 'expert-interview-playbook'],
        problemIds: ['SSA0077', 'SSA0078', 'SSA0079', 'SSA0080', 'SSA0084', 'SSA0085', 'SSA0086', 'SSA0088', 'SSA0089', 'SSA0090', 'SSA0091', 'SSA0092'],
      },
      {
        title: 'Platform Infrastructure & Global Scale',
        guideSlugs: ['observability', 'deployment-release'],
        problemIds: ['SSA0093', 'SSA0094', 'SSA0095', 'SSA0096', 'SSA0097', 'SSA0098', 'SSA0099', 'SSA0100', 'SSA0101', 'SSA0102', 'SSA0103', 'SSA0104', 'SSA0105'],
      },
    ],
  },
  {
    id: 'solutions-architect',
    name: 'Enterprise Solutions Architect',
    family: 'architecture',
    whoFor: 'Customer-facing and enterprise architects designing edge delivery, storage, release pipelines, and cloud foundations.',
    prerequisites: ['Networking & DNS fundamentals', 'API gateway & storage trade-offs'],
    estimatedHours: 38,
    availability: 'partial',
    sections: [
      {
        title: 'Edge, Storage, APIs & Release Governance',
        guideSlugs: ['apis-communication', 'cdn-edge', 'object-storage', 'deployment-release', 'cost-optimization'],
        problemIds: ['SSA0017', 'SSA0018', 'SSA0019', 'SSA0020', 'SSA0025', 'SSA0026', 'SSA0027', 'SSA0028', 'SSA0073', 'SSA0074', 'SSA0075', 'SSA0076', 'SSA0098'],
      },
      {
        title: 'AWS / Azure / GCP Cloud Design & Landing Zones (Upcoming Batch)',
        guideSlugs: [],
        problemIds: [],
      },
    ],
  },
  {
    id: 'ml-engineer',
    name: 'ML Systems Engineer',
    family: 'data-ml',
    whoFor: 'Engineers taking ML models from notebooks to low-latency online and high-throughput batch production systems.',
    prerequisites: ['Python & ML basics', 'Backend APIs & data pipelines'],
    estimatedHours: 30,
    availability: 'available',
    sections: [
      {
        title: 'Data Pipelines, Feature Stores & Training Infra',
        guideSlugs: ['ml-fundamentals', 'data-pipelines', 'feature-engineering', 'training-infra'],
        problemIds: ['ML0001', 'ML0002', 'ML0003', 'ML0004', 'ML0009', 'ML0010', 'ML0011', 'ML0012', 'ML0013', 'ML0014', 'ML0015', 'ML0016', 'ML0017', 'ML0018', 'ML0019', 'ML0020'],
      },
      {
        title: 'Evaluation, Registry, Batch & Online Serving',
        guideSlugs: ['model-evaluation', 'model-registry', 'batch-inference', 'online-inference'],
        problemIds: ['ML0025', 'ML0026', 'ML0027', 'ML0028', 'ML0029', 'ML0030', 'ML0031', 'ML0032', 'ML0033', 'ML0034', 'ML0035', 'ML0036', 'ML0037', 'ML0038', 'ML0039', 'ML0040'],
      },
    ],
  },
  {
    id: 'mlops-engineer',
    name: 'MLOps Platform Engineer',
    family: 'data-ml',
    whoFor: 'Platform engineers building reproducible training clusters, model registries, canary rollouts, and model observability.',
    prerequisites: ['ML lifecycle familiarity', 'Containers & CI/CD basics'],
    estimatedHours: 26,
    availability: 'partial',
    sections: [
      {
        title: 'Training, Tracking, Registry & Serving Operations',
        guideSlugs: ['training-infra', 'experiment-tracking', 'model-evaluation', 'model-registry', 'online-inference'],
        problemIds: ['ML0017', 'ML0018', 'ML0019', 'ML0020', 'ML0021', 'ML0022', 'ML0023', 'ML0024', 'ML0029', 'ML0030', 'ML0031', 'ML0032', 'ML0037', 'ML0038', 'ML0039', 'ML0040'],
      },
      {
        title: 'Telemetry & Safe Releases',
        guideSlugs: ['observability', 'deployment-release'],
        problemIds: ['SSA0069', 'SSA0070', 'SSA0071', 'SSA0072', 'SSA0073', 'SSA0074', 'SSA0075', 'SSA0076'],
      },
    ],
  },
  {
    id: 'data-engineer',
    name: 'Data Platform Engineer',
    family: 'data-ml',
    whoFor: 'Engineers designing event ingestion, partitioned storage, streaming feature pipelines, and batch scoring.',
    prerequisites: ['SQL & data modeling', 'Distributed storage basics'],
    estimatedHours: 24,
    availability: 'available',
    sections: [
      {
        title: 'Storage, Sharding & Event Streams',
        guideSlugs: ['relational-databases', 'partitioning-sharding', 'object-storage', 'pubsub-events'],
        problemIds: ['SSA0007', 'SSA0013', 'SSA0014', 'SSA0015', 'SSA0016', 'SSA0017', 'SSA0018', 'SSA0033', 'SSA0034', 'SSA0035', 'SSA0036', 'SSA0105'],
      },
      {
        title: 'Collection, Pipelines, Feature Engineering & Batch Scoring',
        guideSlugs: ['data-collection-labeling', 'data-pipelines', 'feature-engineering', 'batch-inference'],
        problemIds: ['ML0003', 'ML0005', 'ML0006', 'ML0007', 'ML0008', 'ML0009', 'ML0010', 'ML0011', 'ML0012', 'ML0013', 'ML0014', 'ML0015', 'ML0016', 'ML0033', 'ML0034', 'ML0035', 'ML0036'],
      },
    ],
  },
  {
    id: 'data-scientist',
    name: 'Applied Data Scientist',
    family: 'data-ml',
    whoFor: 'Data scientists bridging offline experimentation, labeling quality, data leakage prevention, and batch/model evaluation.',
    prerequisites: ['Statistics & ML modeling', 'Python notebooks'],
    estimatedHours: 18,
    availability: 'available',
    sections: [
      {
        title: 'Data Quality, Features & Reproducible Experiments',
        guideSlugs: ['ml-fundamentals', 'data-collection-labeling', 'feature-engineering', 'experiment-tracking'],
        problemIds: ['ML0001', 'ML0002', 'ML0003', 'ML0004', 'ML0005', 'ML0006', 'ML0007', 'ML0008', 'ML0013', 'ML0014', 'ML0015', 'ML0016', 'ML0021', 'ML0022', 'ML0023', 'ML0024'],
      },
      {
        title: 'Model Evaluation & Batch Scoring',
        guideSlugs: ['model-evaluation', 'batch-inference'],
        problemIds: ['ML0025', 'ML0026', 'ML0027', 'ML0028', 'ML0033', 'ML0034', 'ML0035', 'ML0036'],
      },
    ],
  },
  {
    id: 'ai-engineer',
    name: 'AI / LLM Engineer',
    family: 'ai-llm',
    whoFor: 'Engineers building production RAG pipelines, semantic caching, LLM gateways, quality gates, and tool-using assistants.',
    prerequisites: ['Backend API design', 'Prompting & embeddings fundamentals'],
    estimatedHours: 24,
    availability: 'partial',
    sections: [
      {
        title: 'RAG, Serving Economics, Quality Gates & Agents',
        guideSlugs: ['rag-foundations', 'llm-serving-cost', 'llm-quality-gates', 'llm-agents', 'caching', 'apis-communication'],
        problemIds: ['LLM0001', 'LLM0002', 'LLM0003', 'LLM0004', 'LLM0005', 'LLM0006', 'LLM0007', 'LLM0008', 'SSA0021', 'SSA0051'],
      },
      {
        title: 'Prompt Engineering, Fine-Tuning & Guardrails Expansion (Upcoming Batch)',
        guideSlugs: [],
        problemIds: [],
      },
    ],
  },
  {
    id: 'senior-ai-engineer',
    name: 'Senior AI Architect',
    family: 'ai-llm',
    whoFor: 'Senior engineers architecting hybrid ML + LLM platforms with strict ACL security, cost control, and reliability.',
    prerequisites: ['Production LLM/ML serving', 'Distributed systems fundamentals'],
    estimatedHours: 34,
    availability: 'partial',
    sections: [
      {
        title: 'Enterprise RAG, Routing, Evals & Guardrails',
        guideSlugs: ['rag-foundations', 'llm-serving-cost', 'llm-quality-gates', 'llm-agents'],
        problemIds: ['LLM0001', 'LLM0002', 'LLM0003', 'LLM0004', 'LLM0005', 'LLM0006', 'LLM0007', 'LLM0008'],
      },
      {
        title: 'ML Serving, Resilience & Cost Optimization',
        guideSlugs: ['online-inference', 'feature-engineering', 'reliability-patterns', 'cost-optimization'],
        problemIds: ['ML0037', 'ML0038', 'ML0039', 'ML0040', 'SSA0061', 'SSA0062', 'SSA0063', 'SSA0064', 'SSA0077', 'SSA0078', 'SSA0079', 'SSA0080'],
      },
    ],
  },
  {
    id: 'agentic-ai-engineer',
    name: 'Agentic AI Engineer',
    family: 'ai-llm',
    whoFor: 'Engineers designing multi-step autonomous agents with MCP tool routing, memory, HITL approvals, and trace evals.',
    prerequisites: ['LLM APIs & function calling', 'Idempotent backend workflows'],
    estimatedHours: 22,
    availability: 'partial',
    sections: [
      {
        title: 'Tool Execution, Idempotency & Safety Foundations',
        guideSlugs: ['llm-agents', 'llm-quality-gates', 'rag-foundations', 'idempotency-ordering', 'reliability-patterns'],
        problemIds: ['LLM0004', 'LLM0005', 'LLM0008', 'SSA0037', 'SSA0040', 'SSA0061', 'SSA0062'],
      },
      {
        title: 'Dedicated Agentic AI Track (15 Guides & 12 Agent Labs — Upcoming Batch)',
        guideSlugs: ['agent-loop-react', 'tool-use-function-calling', 'agent-memory-state'],
        problemIds: ['AGT0001', 'AGT0002', 'AGT0003'],
      },
    ],
  },
  {
    id: 'devops-engineer',
    name: 'DevOps & Release Engineer',
    family: 'cloud-platform',
    whoFor: 'Engineers owning CI/CD pipelines, zero-downtime rollouts, autoscaling, observability, and cloud cost control.',
    prerequisites: ['Linux & containers', 'HTTP load balancing basics'],
    estimatedHours: 24,
    availability: 'partial',
    sections: [
      {
        title: 'Compute, Load Balancing, Release & Autoscaling',
        guideSlugs: ['servers-compute', 'load-balancing', 'deployment-release', 'autoscaling', 'observability', 'cost-optimization'],
        problemIds: ['SSA0041', 'SSA0042', 'SSA0043', 'SSA0044', 'SSA0045', 'SSA0046', 'SSA0047', 'SSA0048', 'SSA0065', 'SSA0066', 'SSA0067', 'SSA0068', 'SSA0073', 'SSA0074', 'SSA0075', 'SSA0076', 'SSA0102'],
      },
      {
        title: 'Kubernetes, Terraform & GitOps Track (Upcoming Batch)',
        guideSlugs: [],
        problemIds: [],
      },
    ],
  },
  {
    id: 'sre',
    name: 'Site Reliability Engineer (SRE)',
    family: 'cloud-platform',
    whoFor: 'Engineers responsible for SLOs, error budgets, failover, distributed tracing, and production incident response.',
    prerequisites: ['Production operations exposure', 'Monitoring & networking fundamentals'],
    estimatedHours: 26,
    availability: 'partial',
    sections: [
      {
        title: 'Resilience, Observability & Failure Recovery',
        guideSlugs: ['load-balancing', 'db-scaling-replication', 'reliability-patterns', 'autoscaling', 'observability', 'deployment-release'],
        problemIds: ['SSA0012', 'SSA0046', 'SSA0061', 'SSA0062', 'SSA0063', 'SSA0064', 'SSA0065', 'SSA0066', 'SSA0067', 'SSA0068', 'SSA0069', 'SSA0070', 'SSA0071', 'SSA0072', 'SSA0073', 'SSA0074', 'SSA0100', 'SSA0101'],
      },
      {
        title: 'SLO Burn, Chaos & Incident Runbook Labs (Upcoming Batch)',
        guideSlugs: [],
        problemIds: [],
      },
    ],
  },
  {
    id: 'cloud-architect',
    name: 'Cloud & Landing Zone Architect',
    family: 'cloud-platform',
    whoFor: 'Cloud architects designing multi-account Landing Zones, cloud migrations, and multi-region DR across AWS, Azure, and GCP.',
    prerequisites: ['Cloud networking & IAM concepts', 'Enterprise security fundamentals'],
    estimatedHours: 30,
    availability: 'coming-soon',
    sections: [
      {
        title: 'Core Multi-Region, Storage & Resilience Prerequisites',
        guideSlugs: ['cdn-edge', 'object-storage', 'consistency', 'reliability-patterns', 'cost-optimization', 'deployment-release'],
        problemIds: ['SSA0025', 'SSA0028', 'SSA0058', 'SSA0074', 'SSA0077', 'SSA0079', 'SSA0080', 'SSA0104'],
      },
      {
        title: 'AWS / Azure / GCP Design, Migration & Landing Zones (Upcoming Batch)',
        guideSlugs: ['kubernetes-cluster-architecture', 'iac-terraform-state', 'cloud-zero-trust-security'],
        problemIds: ['CLD0001', 'CLD0002', 'CLD0006', 'CLD0010'],
      },
    ],
  },
  {
    id: 'forward-deployed-engineer',
    name: 'Forward Deployed Engineer (FDE)',
    family: 'cloud-platform',
    whoFor: 'Customer-facing systems engineers integrating messy legacy APIs, CDC pipelines, VPC/PrivateLink boundaries, and incident fixes fast.',
    prerequisites: ['Backend APIs & SQL fundamentals', 'Container & networking basics'],
    estimatedHours: 24,
    availability: 'partial',
    sections: [
      {
        title: 'Integration, CDC Pipelines & Blast-Radius Isolation',
        guideSlugs: ['apis-communication', 'queues', 'pubsub-events', 'reliability-patterns', 'observability', 'cloud-zero-trust-security'],
        problemIds: ['SSA0005', 'SSA0012', 'CLD0001', 'CLD0012'],
      },
    ],
  },
  {
    id: 'inference-engineer',
    name: 'Inference Engineer',
    family: 'ai-llm',
    whoFor: 'Engineers optimizing LLM/model serving: VRAM & KV-cache sizing, continuous batching, quantization, TTFT/TPOT SLOs, and $/1M tokens.',
    prerequisites: ['Distributed systems basics', 'Transformer & GPU memory fundamentals'],
    estimatedHours: 24,
    availability: 'partial',
    sections: [
      {
        title: 'LLM Serving, Caching, Latency & Cost Optimization',
        guideSlugs: ['llm-serving-cost', 'online-inference', 'caching', 'load-balancing', 'cost-optimization', 'observability'],
        problemIds: ['SSA0021', 'SSA0077', 'CLD0004'],
      },
    ],
  },
  {
    id: 'ai-infrastructure-architect',
    name: 'AI Infrastructure Engineer & Architect',
    family: 'ai-llm',
    whoFor: 'Architects designing multi-node GPU clusters, NVLink/InfiniBand topologies, multi-tenant scheduling, and resilient AI platforms.',
    prerequisites: ['Kubernetes & cloud networking', 'GPU serving & distributed training concepts'],
    estimatedHours: 30,
    availability: 'partial',
    sections: [
      {
        title: 'GPU Clusters, Multi-Tenant Isolation & High-Availability AI',
        guideSlugs: ['kubernetes-cluster-architecture', 'llm-serving-cost', 'rag-foundations', 'reliability-patterns', 'cloud-zero-trust-security'],
        problemIds: ['CLD0001', 'CLD0004', 'CLD0012'],
      },
    ],
  },
]

export const roleById = (id: string): RoleRoadmap | undefined => ROLES.find(r => r.id === id)

/** Public alias used by roadmaps, the AI generator, and public docs. */
export const ROLE_ROADMAPS: RoleRoadmap[] = ROLES
