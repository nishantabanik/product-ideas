import type { Problem } from './types'

const n = (id: string, type: string, col: number, row = 0) => ({ id, type, x: 40 + col * 220, y: 200 + row * 140 })
const e = (...pairs: [string, string][]): [string, string][] => pairs

const ML_EXTRA_CATALOG = [
  ['Design an MLOps Training Pipeline', 'MLOps & Production ML', 'hard'],
  ['Design a Feature Store', 'MLOps & Production ML', 'hard'],
  ['Design a Model Registry', 'MLOps & Production ML', 'medium'],
  ['Design an A/B Testing Platform for ML', 'MLOps & Production ML', 'hard'],
  ['Design a Drift Detection System', 'MLOps & Production ML', 'medium'],
  ['Design a Distributed Training Cluster', 'Large-Scale ML', 'hard'],
  ['Design a Recommendation Engine API', 'Large-Scale ML', 'hard'],
  ['Design a Real-Time Inference Service', 'MLOps & Production ML', 'medium'],
  ['Design an Online Feature Computation Layer', 'MLOps & Production ML', 'hard'],
  ['Design a Model Shadow Mode Testing System', 'MLOps & Production ML', 'medium'],
  ['Design an ML Experiment Tracking System', 'MLOps & Production ML', 'easy'],
  ['Design a Batch Scoring Pipeline', 'Large-Scale ML', 'medium'],
  ['Design a Labelling Pipeline', 'MLOps & Production ML', 'medium'],
  ['Design an Embedding Service', 'Large-Scale ML', 'medium'],
  ['Design a Hyperparameter Search System', 'Large-Scale ML', 'hard'],
  ['Design a Model Serving Gateway', 'MLOps & Production ML', 'medium'],
  ['Design a Training Data Versioning System', 'MLOps & Production ML', 'medium'],
  ['Design a Federated Learning Coordinator', 'Large-Scale ML', 'hard'],
  ['Design an AutoML Pipeline', 'Large-Scale ML', 'hard'],
  ['Design a Model Compression Pipeline', 'Large-Scale ML', 'medium'],
]

export const PROBLEMS_ML_EXTRA: Problem[] = [
  {
    id: 'ML0041', buildId: 'ML0041', fixId: 'FTM0041',
    slug: 'design-mlops-pipeline',
    title: 'Design an MLOps Training Pipeline',
    track: 'ml', section: 'MLOps & Production ML', level: 'hard', minutes: 35,
    concepts: ['CI/CD for ML', 'artifact versioning', 'model registry', 'fraud detection'],
    playable: true,
    statement: 'Design an automated ML pipeline that trains, evaluates, and deploys a fraud detection model on a weekly schedule with automatic rollback if accuracy drops.',
    hint: 'Artifact store for model versions; evaluation gate before deployment; rollback by version pointer.',
    requirements: [
      { id: 'r1', text: 'Queue/scheduler for pipeline triggers', check: { type: 'hasComponent', component: 'queue' }, points: 25 },
      { id: 'r2', text: 'App server for training workers', check: { type: 'hasComponent', component: 'app-server' }, points: 25 },
      { id: 'r3', text: 'Object storage for model artifacts', check: { type: 'hasComponent', component: 'object-storage' }, points: 25 },
      { id: 'r4', text: 'Database for experiment tracking', check: { type: 'hasComponent', component: 'postgres' }, points: 25 },
    ],
    solution: { nodes: [n('c','web-client',0), n('sched','queue',1), n('train','app-server',2), n('store','object-storage',3), n('db','postgres',4), n('serve','app-server',3,1)], edges: e(['c','sched'],['sched','train'],['train','store'],['train','db'],['store','serve']), explain: 'Scheduler triggers training; worker trains and logs metrics to DB; artifact pushed to object storage; evaluation gate compares to baseline; deployment updates serving pointer.' },
    broken: { nodes: [n('c','web-client',0), n('train','app-server',1), n('db','postgres',2)], edges: e(['c','train'],['train','db']) },
  },
  {
    id: 'ML0042', buildId: 'ML0042', fixId: 'FTM0042',
    slug: 'design-feature-store-system',
    title: 'Design a Feature Store',
    track: 'ml', section: 'MLOps & Production ML', level: 'hard', minutes: 35,
    concepts: ['feature store', 'training-serving skew', 'point-in-time correctness'],
    playable: true,
    statement: 'Design a feature store for 50 ML teams: offline store for training (point-in-time correct joins), online store for inference (<5 ms lookup), and a materialisation pipeline.',
    hint: 'Offline store (Parquet/BigQuery); online store (Redis); materialisation job syncs them.',
    requirements: [
      { id: 'r1', text: 'Object storage for offline feature data', check: { type: 'hasComponent', component: 'object-storage' }, points: 25 },
      { id: 'r2', text: 'Cache for online feature serving', check: { type: 'hasComponent', component: 'redis' }, points: 30 },
      { id: 'r3', text: 'App server for feature serving API', check: { type: 'hasComponent', component: 'app-server' }, points: 25 },
      { id: 'r4', text: 'Database for feature registry metadata', check: { type: 'hasComponent', component: 'postgres' }, points: 20 },
    ],
    solution: { nodes: [n('c','web-client',0), n('api','app-server',1), n('cache','redis',2), n('store','object-storage',3), n('db','postgres',2,1)], edges: e(['c','api'],['api','cache'],['cache','store'],['api','db']), explain: 'Offline store holds historical features; materialisation job pushes to Redis; serving API does low-latency Redis lookup; metadata DB tracks feature definitions.' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('db','postgres',2)], edges: e(['c','api'],['api','db']) },
  },
  {
    id: 'ML0043', buildId: 'ML0043', fixId: 'FTM0043',
    slug: 'design-drift-detection',
    title: 'Design a Drift Detection System',
    track: 'ml', section: 'MLOps & Production ML', level: 'medium', minutes: 25,
    concepts: ['data drift', 'PSI', 'monitoring'],
    playable: true,
    statement: 'Design a drift detection system that monitors feature distributions of a production ML model hourly and triggers retraining alerts when PSI > 0.2.',
    hint: 'Log predictions to stream; hourly batch computes PSI vs training baseline; alert on threshold breach.',
    requirements: [
      { id: 'r1', text: 'Stream processor for prediction logging', check: { type: 'hasComponent', component: 'stream-processor' }, points: 30 },
      { id: 'r2', text: 'Object storage for feature baselines', check: { type: 'hasComponent', component: 'object-storage' }, points: 25 },
      { id: 'r3', text: 'App server for drift computation', check: { type: 'hasComponent', component: 'app-server' }, points: 25 },
      { id: 'r4', text: 'Queue for retraining trigger alerts', check: { type: 'hasComponent', component: 'queue' }, points: 20 },
    ],
    solution: { nodes: [n('c','web-client',0), n('sp','stream-processor',1), n('store','object-storage',2), n('drift','app-server',3), n('q','queue',4)], edges: e(['c','sp'],['sp','store'],['store','drift'],['drift','q']), explain: 'Stream processor logs prediction features to object storage hourly; drift job computes PSI vs training baseline; alert enqueued if PSI > threshold -> retraining pipeline.' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('db','postgres',2)], edges: e(['c','api'],['api','db']) },
  },
  {
    id: 'ML0044', buildId: 'ML0044', fixId: 'FTM0044',
    slug: 'design-recommendation-engine-api',
    title: 'Design a Recommendation Engine API',
    track: 'ml', section: 'Large-Scale ML', level: 'hard', minutes: 40,
    concepts: ['two-stage retrieval', 'two-tower', 'ranking', 'ANN search', 'feature store'],
    playable: true,
    statement: 'Design a recommendation API for 50M users x 1M products: <100 ms latency, retrieval + ranking pipeline.',
    hint: 'Two-stage: ANN retrieval (1000 candidates) -> neural ranking -> top 50.',
    requirements: [
      { id: 'r1', text: 'Vector database for ANN retrieval', check: { type: 'hasComponent', component: 'vector-db' }, points: 30 },
      { id: 'r2', text: 'App server for ranking model inference', check: { type: 'hasComponent', component: 'app-server' }, points: 30 },
      { id: 'r3', text: 'Cache for pre-computed recommendations', check: { type: 'hasComponent', component: 'redis' }, points: 20 },
      { id: 'r4', text: 'Load balancer for traffic distribution', check: { type: 'hasComponent', component: 'load-balancer' }, points: 20 },
    ],
    solution: { nodes: [n('c','web-client',0), n('lb','load-balancer',1), n('api','app-server',2), n('vdb','vector-db',3), n('rank','app-server',4), n('cache','redis',3,1)], edges: e(['c','lb'],['lb','api'],['api','vdb'],['vdb','rank'],['api','cache']), explain: 'API checks cache first; on miss: ANN retrieval from vector DB -> top 1000; ranking model scores and returns top 50; cache result per user (60s TTL).' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('db','postgres',2)], edges: e(['c','api'],['api','db']) },
  },
  {
    id: 'ML0045', buildId: 'ML0045', fixId: 'FTM0045',
    slug: 'design-real-time-ml-inference',
    title: 'Design a Real-Time ML Inference Service',
    track: 'ml', section: 'MLOps & Production ML', level: 'medium', minutes: 25,
    concepts: ['model serving', 'GPU autoscaling', 'dynamic batching', 'fraud detection'],
    playable: true,
    statement: 'Design an ML inference service for a fraud detection model: <50 ms p99, 10,000 predictions/sec, with dynamic batching and GPU autoscaling.',
    hint: 'Model server with dynamic batching; GPU instances; cache for repeated inputs.',
    requirements: [
      { id: 'r1', text: 'App server for model serving', check: { type: 'hasComponent', component: 'app-server' }, points: 30 },
      { id: 'r2', text: 'Cache for repeated prediction inputs', check: { type: 'hasComponent', component: 'redis' }, points: 30 },
      { id: 'r3', text: 'Load balancer for inference requests', check: { type: 'hasComponent', component: 'load-balancer' }, points: 20 },
      { id: 'r4', text: 'Queue for batch request buffering', check: { type: 'hasComponent', component: 'queue' }, points: 20 },
    ],
    solution: { nodes: [n('c','web-client',0), n('lb','load-balancer',1), n('serve','app-server',2), n('cache','redis',3), n('q','queue',2,1)], edges: e(['c','lb'],['lb','serve'],['serve','cache'],['serve','q']), explain: 'Load balancer distributes; model server batches requests (5 ms window); checks cache for repeated inputs; GPU processes batch; autoscales on queue depth.' },
    broken: { nodes: [n('c','web-client',0), n('serve','app-server',1), n('db','postgres',2)], edges: e(['c','serve'],['serve','db']) },
  },
  ...ML_EXTRA_CATALOG.slice(5).map(([title, section, level], i) => {
    const idx = i + 46
    const id = `ML${String(idx).padStart(4, '0')}`
    const fixId = `FTM${String(idx).padStart(4, '0')}`
    return {
      id, buildId: id, fixId,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      title, track: 'ml' as const, section: section as string, level: level as 'easy' | 'medium' | 'hard',
      minutes: level === 'easy' ? 15 : level === 'medium' ? 25 : 35,
      concepts: title.toLowerCase().includes('recommendation')
        ? ['retrieval', 'ranking', 'two-tower']
        : title.toLowerCase().includes('fraud')
          ? ['fraud detection', 'feature store', 'model drift']
          : ['ml-systems', 'scalability'],
      playable: false,
    }
  }),
]
