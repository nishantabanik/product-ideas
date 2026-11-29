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

const mlopsDesign: Guide = {
  slug: 'mlops-pipeline-design',
  track: 'ml',
  group: 'MLOps & Production ML',
  tier: 'Advanced',
  section: 'Section 11',
  title: 'MLOps Pipeline Design',
  intro: 'MLOps applies DevOps principles to machine learning: automated training, versioned artifacts, continuous evaluation, and safe deployment. Without MLOps, models decay silently and teams cannot reproduce results.',
  outcome: 'You will design a CI/CD pipeline for ML that covers data validation, training, evaluation, model registry, and staged deployment with rollback.',
  labIds: [],
  chapters: [
    ch('mlops-overview', 'Overview', 'MLOps maturity levels', 'From manual to automated.', [
      table('Maturity levels', ['Level', 'Description', 'Automation'], [
        ['Level 0', 'Manual training via notebooks; ad-hoc deployment', 'None'],
        ['Level 1', 'Automated training pipeline; model registry; manual deployment', 'Training'],
        ['Level 2', 'CI/CD for ML; triggered retraining on data drift; automated deployment', 'Full'],
      ]),
      key('Most teams are Level 0–1. Level 2 requires significant investment; justify with model count and update frequency.'),
    ]),
    ch('mlops-pipeline', 'Pipeline', 'ML pipeline components', 'The five stages.', [
      steps(['Data ingestion & validation (Great Expectations, TFDV)', 'Feature engineering & transformation (FeatureForm, Feast)', 'Model training (triggered by schedule or data drift detection)', 'Model evaluation (compare to baseline on held-out test set + shadow traffic)', 'Model deployment (registry → staging → canary → production)']),
      p('Each stage is a DAG node in a pipeline orchestrator (Kubeflow Pipelines, Vertex Pipelines, Airflow, Metaflow). Artifacts (datasets, models) are versioned and stored in an artifact store (MLflow, GCS/S3).'),
    ]),
    ch('mlops-ct-cd', 'CT/CD', 'Continuous Training & Delivery', 'When to retrain and how to deploy safely.', [
      p('Retraining triggers: (1) scheduled (weekly), (2) data drift detected (feature distribution shift), (3) model performance degradation (accuracy below threshold on production traffic sample), (4) new labelled data batch available.'),
      p('Deployment: shadow mode (new model runs in parallel, predictions not served), A/B test (10% traffic), canary (1%→10%→50%→100%), blue-green swap. Rollback: redirect traffic to previous model version; previous version stays warm in registry.'),
    ]),
    ch('mlops-monitoring', 'Monitoring', 'ML-specific monitoring', 'Beyond error rate and latency.', [
      table('What to monitor', ['Signal', 'Tool', 'Action on anomaly'], [
        ['Prediction distribution shift', 'Evidently, WhyLogs', 'Alert + trigger retraining'],
        ['Feature distribution (data drift)', 'FeatureForm, Evidently', 'Alert + data team investigation'],
        ['Model accuracy on labelled sample', 'Custom eval script', 'Alert + rollback if below baseline'],
        ['Latency per model version', 'Prometheus', 'Roll back if p99 > SLO'],
        ['Feature skew (train vs serve)', 'TFDV', 'Block deployment'],
      ]),
    ]),
  ],
}

const featureStore: Guide = {
  slug: 'feature-store-architecture',
  track: 'ml',
  group: 'MLOps & Production ML',
  tier: 'Advanced',
  section: 'Section 11',
  title: 'Feature Store Architecture',
  intro: 'Feature stores eliminate the training-serving skew problem by providing a single source of feature truth for both model training and online inference. Feast, Tecton, and Hopsworks are leading implementations.',
  outcome: 'You will design a feature store with offline (training) and online (inference) paths, explain point-in-time correctness, and design a feature pipeline with backfilling.',
  labIds: [],
  chapters: [
    ch('fs-problem', 'Problem', 'The training-serving skew problem', 'Why feature stores exist.', [
      p('Training-serving skew: the feature computation logic differs between offline (training time) and online (inference time). Result: model performs well in training but degrades in production. The fix: compute features once, store them, serve them from the same store to both training and inference.'),
      key('Feature stores are the data layer for ML. They decouple feature computation from model training and serving.'),
    ]),
    ch('fs-architecture', 'Architecture', 'Offline and online stores', 'Two stores, one source of truth.', [
      p('Offline store: columnar (Parquet on S3, BigQuery). Used for training data retrieval and historical feature analysis. Supports time-travel queries.'),
      p('Online store: low-latency key-value (Redis, DynamoDB, Bigtable). Serves features during inference (<10 ms). Contains only the latest feature value per entity.'),
      p('Materialisation job: periodically copies features from offline to online store. Runs on schedule (hourly) or event-triggered.'),
    ]),
    ch('fs-pit', 'Point-in-time', 'Point-in-time correct joins', 'The core correctness guarantee.', [
      p('Training data must only use features available at the time of the label. Example: predicting churn — the feature "purchases in last 7 days" must be computed as of the label date, not today. Naive join uses latest feature values → data leakage.'),
      p('Point-in-time join: for each training example (entity, label_timestamp), use the feature value as of label_timestamp (the most recent value at or before that timestamp).'),
      myth('Using the latest feature value for training is fine', 'This introduces data leakage: the model sees future information during training. It will appear to perform well but fail in production because the future information is not available at inference time.'),
    ]),
    ch('fs-serving', 'Serving', 'Feature serving for inference', 'Low-latency online retrieval.', [
      p('Inference request: modelServer.predict(entityId). Feature server: batch fetch features for entityId from online store (Redis HMGET). Return feature vector. Total latency: <5 ms for 20 features.'),
      faq('How do you handle features that are computed in real-time (not materialised)?', 'On-demand features: compute at inference time from the request payload. Example: "distance from user to nearest store" computed from the request\'s lat/lon. Feast supports on-demand feature views.'),
    ]),
  ],
}

const modelRegistry: Guide = {
  slug: 'model-registry-versioning',
  track: 'ml',
  group: 'MLOps & Production ML',
  tier: 'Advanced',
  section: 'Section 11',
  title: 'Model Registry & Versioning',
  intro: 'A model registry is the system of record for trained models. It tracks lineage (which data and code produced this model), manages lifecycle stages, and enables reproducible deployments.',
  outcome: 'You will design a model registry with artifact storage, metadata indexing, lineage tracking, and stage promotion workflows.',
  labIds: [],
  chapters: [
    ch('mr-concepts', 'Concepts', 'Registry concepts', 'What belongs in a model registry.', [
      terms([
        ['Registered model', 'Named entity representing a logical model (e.g. "fraud-detection-v2")'],
        ['Model version', 'A specific trained artifact linked to a registered model'],
        ['Stage', 'Lifecycle stage: Staging → Validation → Production → Archived'],
        ['Lineage', 'Which training run, dataset version, and code commit produced this model version'],
        ['Alias', 'Human-friendly pointer to a version (e.g. "champion", "challenger")'],
      ]),
    ]),
    ch('mr-storage', 'Storage', 'Artifact storage', 'Where models live.', [
      p('Model artifacts (weights, serialised pipeline, preprocessing transformers) stored in object storage (S3/GCS). Registry stores metadata and a pointer to the artifact URI. Artifact versioned by content hash — same weights → same hash → dedup storage.'),
    ]),
    ch('mr-promotion', 'Promotion', 'Stage promotion workflow', 'From training to production.', [
      steps(['Training job completes → log model to registry (MLflow.log_model) → auto-advance to Staging', 'CI/CD validation: run evaluation suite on test set → compare to current Production model', 'If new model wins (accuracy, latency, fairness): promote to Production → old Production → Archived', 'Deployment pipeline reads "Production" alias → pulls artifact → deploys to serving cluster', 'Rollback: change alias "Production" to point to previous version → serving cluster picks up on next sync']),
    ]),
    ch('mr-lineage', 'Lineage', 'Lineage and reproducibility', 'Reproduce any model version.', [
      p('Each model version records: training dataset version (hash), code commit SHA, hyperparameters, environment (Docker image hash), training metrics. Given any model version, you can reproduce the exact training run.'),
      faq('How do MLflow and Vertex Model Registry differ?', 'MLflow: open-source, self-hosted, language-agnostic, integrates with any framework. Vertex AI Model Registry: fully managed, integrated with Vertex Pipelines and Vertex Endpoints, GCP-only. Use MLflow for multi-cloud or on-prem; Vertex if already on GCP.'),
    ]),
  ],
}

const abTestingML: Guide = {
  slug: 'ab-testing-ml',
  track: 'ml',
  group: 'MLOps & Production ML',
  tier: 'Advanced',
  section: 'Section 12',
  title: 'A/B Testing for ML Models',
  intro: 'Online A/B testing is the gold standard for evaluating model changes in production. Offline metrics (AUC, RMSE) do not always predict business impact. A/B tests measure the actual business metric with real users.',
  outcome: 'You will design an A/B test for a model change: traffic splitting, metric selection, sample size calculation, and statistical significance testing.',
  labIds: [],
  chapters: [
    ch('ab-design', 'Design', 'Experiment design', 'The five design decisions.', [
      steps(['Define the primary metric (conversion rate, revenue per user, click-through rate)', 'Define guardrail metrics (latency, error rate — must not regress)', 'Calculate required sample size (power analysis: α=0.05, β=0.2, expected effect size)', 'Choose traffic split (50/50 for speed; 90/10 for risk aversion)', 'Set experiment duration (minimum 2 weeks to capture weekly seasonality)']),
      formula('Sample size per variant', 'n = 2 × (Z_α + Z_β)² × σ² / Δ²', 'Δ = 2% lift, σ = 10% std dev → n ≈ 3,900 per variant'),
    ]),
    ch('ab-assignment', 'Assignment', 'Traffic splitting', 'Deterministic user assignment.', [
      p('Hash(userId + experimentId) mod 100 → bucket. Buckets 0–49 → control; 50–99 → treatment. Deterministic: same user always gets same variant in the same experiment. No session state needed.'),
      myth('Random per-request assignment is fine', 'Per-request random assignment means the same user sees both variants across requests → contamination. User-level assignment ensures consistent experience and clean analysis.'),
    ]),
    ch('ab-analysis', 'Analysis', 'Statistical analysis', 'Avoid false positives.', [
      p('Frequentist: t-test for continuous metrics, z-test for proportions. Reject H₀ if p < 0.05. Report confidence interval — not just p-value. Bayesian: compute P(treatment > control) — more intuitive; allows optional stopping.'),
      p('Multiple testing correction: running 20 metrics with α=0.05 → ~1 false positive. Use Bonferroni or Benjamini-Hochberg correction.'),
      key('Never stop an experiment early because a metric looks significant. Peeking inflates false positive rate.'),
    ]),
    ch('ab-shadow', 'Shadow Mode', 'Shadow mode vs A/B test', 'Two complementary evaluation approaches.', [
      p('Shadow mode: new model runs alongside production model; predictions logged but NOT served. Zero user impact. Used to validate correctness, latency, and feature pipeline before any user sees the model.'),
      p('A/B test: new model serves real predictions to real users. Used to measure business metric impact.'),
      p('Sequence: shadow mode (validate technical correctness) → A/B test (validate business impact) → full rollout.'),
    ]),
  ],
}

const mlDriftDetection: Guide = {
  slug: 'ml-monitoring-drift-detection',
  track: 'ml',
  group: 'MLOps & Production ML',
  tier: 'Advanced',
  section: 'Section 12',
  title: 'ML Monitoring & Drift Detection',
  intro: 'ML models degrade silently. Without monitoring, a model trained on 2020 data continues to serve predictions in 2025 as the world changes. Drift detection finds degradation before it impacts the business.',
  outcome: 'You will design an ML monitoring system that detects data drift, concept drift, and model performance degradation, with automated alerting and retraining triggers.',
  labIds: [],
  chapters: [
    ch('drift-types', 'Drift Types', 'Types of drift', 'Three distinct failure modes.', [
      table('Drift taxonomy', ['Type', 'What changes', 'Example', 'Detection'], [
        ['Data drift (covariate shift)', 'Input feature distribution', 'Age distribution of users shifts', 'Statistical test on feature distributions'],
        ['Concept drift', 'Relationship between features and label', 'What counts as spam changes', 'Model performance metrics on labelled data'],
        ['Label drift', 'Label distribution', 'Fraud rate spikes', 'Monitor label distribution over time'],
      ]),
    ]),
    ch('drift-detection', 'Detection', 'Statistical drift detection', 'Tests and thresholds.', [
      p('Population Stability Index (PSI): measure distribution shift for a continuous feature. PSI < 0.1 → stable; 0.1–0.2 → monitor; > 0.2 → significant drift. Kolmogorov-Smirnov test for continuous features. Chi-squared test for categorical.'),
      p('Tools: Evidently AI (open-source, pre-built drift reports), WhyLogs (lightweight logging), Arize AI (managed platform), Deepchecks.'),
      key('Monitor all input features AND the prediction distribution. The prediction distribution often drifts before individual features do.'),
    ]),
    ch('drift-pipeline', 'Pipeline', 'Monitoring pipeline design', 'From data to alert.', [
      steps(['Log prediction requests and responses to a data lake (Kafka → Parquet on S3)', 'Hourly batch job: compare current hour\'s feature distributions to training baseline', 'Compute PSI per feature; flag features with PSI > 0.2', 'If > 20% of features drift → trigger retraining pipeline alert', 'If model accuracy on labelled sample drops > 2% from baseline → trigger rollback alert']),
    ]),
    ch('drift-groundtruth', 'Ground Truth', 'Obtaining ground truth in production', 'The labelling problem.', [
      p('Immediate labels: fraud (transaction disputed within 24h), click (logged immediately). Delayed labels: churn (know in 30 days), loan default (know in 1 year). No labels: recommendation quality (implicit from engagement).'),
      faq('How do you evaluate a churn model when labels take 30 days?', 'Proxy metrics: 30-day engagement rate. Sample + human review. Random sample 1% of predictions → manually review in 30 days → estimate accuracy. This gives a statistical estimate of model quality before full labels are available.'),
    ]),
  ],
}

const distributedTrainingML: Guide = {
  slug: 'distributed-training-systems',
  track: 'ml',
  group: 'Large-Scale ML',
  tier: 'Expert',
  section: 'Section 13',
  title: 'Distributed Training Systems',
  intro: 'Large models (GPT-scale, image foundation models) cannot fit on a single GPU. Distributed training splits the work across hundreds of GPUs. This guide covers data parallelism, model parallelism, and pipeline parallelism.',
  outcome: 'You will understand data-parallel gradient synchronisation (AllReduce), model-parallel tensor splitting, pipeline parallelism with micro-batches, and mixed-precision training.',
  labIds: [],
  chapters: [
    ch('dist-train-overview', 'Overview', 'Why distributed training', 'The scale imperative.', [
      p('GPT-3: 175B parameters × 2 bytes (fp16) = 350 GB — exceeds any single GPU memory. Training requires forward + backward pass + optimizer state ≈ 6× model size. 350 GB model → 2.1 TB needed → 60 A100s (80 GB each) minimum.'),
      table('Parallelism strategies', ['Strategy', 'Splits', 'Communication', 'Best for'], [
        ['Data parallel', 'Data across GPUs; each GPU has full model copy', 'AllReduce gradients', 'Smaller models'],
        ['Tensor parallel', 'Model layers split across GPUs; each GPU has part of a layer', 'All-to-all within layer', 'Large layers (transformer attention)'],
        ['Pipeline parallel', 'Model stages on different GPUs; pipeline micro-batches', 'Point-to-point (P2P)', 'Very deep models'],
      ]),
    ]),
    ch('dist-train-data-parallel', 'Data Parallel', 'Data-parallel training', 'The standard approach.', [
      p('Each GPU gets a copy of the full model and a shard of the batch. Forward + backward pass on each GPU independently. Gradient synchronisation: AllReduce (ring-reduce) aggregates gradients across all GPUs. Each GPU applies identical gradient update → all copies stay in sync.'),
      p('PyTorch DDP (DistributedDataParallel): overlaps gradient communication with backward pass for efficiency. Horovod: framework-agnostic AllReduce, supports MPI/NCCL.'),
      formula('Linear scaling rule', 'If you scale batch by N, scale LR by √N', 'Batch 32 at LR 0.001 → batch 256 at LR 0.00283'),
    ]),
    ch('dist-train-model-parallel', 'Model Parallel', 'Tensor and pipeline parallelism', 'Split the model itself.', [
      p('Tensor parallelism (Megatron-LM): split attention heads across GPUs. GPU 0 computes heads 0–7, GPU 1 computes heads 8–15. All-to-all communication at each layer boundary. Tight coupling → low latency interconnect (NVLink) required.'),
      p('Pipeline parallelism (GPipe, PipeDream): split model into stages. Stage 0 → GPU 0, Stage 1 → GPU 1. Micro-batching: split each mini-batch into M micro-batches to keep all stages busy. Pipeline bubble = time GPU sits idle = 1/M of total time.'),
    ]),
    ch('dist-train-mixed', 'Mixed Precision', 'Mixed-precision and gradient checkpointing', 'Trade compute for memory.', [
      p('Mixed precision (AMP): parameters and activations in fp16 (half memory). Loss scaling prevents fp16 underflow. Optimizer state in fp32 for stability. 2× memory reduction, 2–4× compute speedup on Tensor Core GPUs.'),
      p('Gradient checkpointing: recompute activations during backward pass instead of storing them. Halves activation memory at the cost of 33% more compute. Essential for very deep models on memory-constrained GPUs.'),
    ]),
  ],
}

const recommendationSystem: Guide = {
  slug: 'recommendation-system-architecture',
  track: 'ml',
  group: 'Large-Scale ML',
  tier: 'Advanced',
  section: 'Section 13',
  title: 'Recommendation System Architecture',
  intro: 'Recommendation systems drive 35% of Amazon purchases and 70% of Netflix watch time. This guide covers the two-stage retrieval + ranking pipeline, collaborative filtering, and the infrastructure to serve recommendations at scale.',
  outcome: 'You will design a recommendation pipeline with candidate generation (embedding-based ANN), feature engineering, ranking model, and <100 ms online serving.',
  labIds: [],
  chapters: [
    ch('rec-overview', 'Overview', 'Two-stage recommendation pipeline', 'Retrieve then rank.', [
      p('Stage 1 — Candidate Generation (retrieval): from millions of items, retrieve ~1,000 candidates relevant to the user. Fast but imprecise. Methods: collaborative filtering (matrix factorisation), embedding-based ANN search, popularity-based fallback.'),
      p('Stage 2 — Ranking: score the 1,000 candidates with a precise but expensive model (gradient boosted trees or neural ranking). Return top 50. The two-stage design is fundamental to serving recommendations in <100 ms.'),
      key('Retrieval must be fast (ANN, O(log N)). Ranking can be expensive (precise model, O(1000)).'),
    ]),
    ch('rec-embeddings', 'Embeddings', 'User and item embeddings', 'The foundation of modern recommendations.', [
      p('Two-tower model: user encoder and item encoder trained together (contrastive learning). User embedding = dense vector representing user preferences. Item embedding = dense vector representing item features. Similarity = dot product (cosine similarity).'),
      p('ANN index: index item embeddings in a vector database (Faiss, Pinecone, Weaviate). At query time: encode user → ANN search → top-K similar items. HNSW index: O(log N) search, 95% recall at 1 ms for 100M items.'),
    ]),
    ch('rec-features', 'Features', 'Feature engineering for ranking', 'Signals that matter.', [
      table('Feature categories', ['Category', 'Examples', 'Source'], [
        ['User features', 'Age, country, subscription tier, historical engagement', 'User profile service'],
        ['Item features', 'Category, price, recency, average rating', 'Item catalog'],
        ['Context features', 'Time of day, device type, session length', 'Request context'],
        ['User-item cross features', 'User\'s past interactions with this item/category', 'Interaction log'],
        ['Collaborative features', 'What similar users engaged with', 'Collaborative filtering signal'],
      ]),
    ]),
    ch('rec-serving', 'Serving', 'Low-latency recommendation serving', '<100 ms end-to-end.', [
      p('Timeline: User request arrives → 5 ms feature retrieval from feature store → 10 ms ANN retrieval (1,000 candidates) → 30 ms ranking model inference → 5 ms business logic filters (inventory, eligibility) → 50 ms total. CDN caches results for 60 seconds for repeat users.'),
      p('Pre-computation: for high-volume users, pre-compute recommendations in batch (nightly), cache in Redis. Serve from cache on request; refresh asynchronously. Latency = 1 ms (cache hit).'),
      faq('How does YouTube handle 2 billion users × 500 hours of video uploaded per minute?', 'YouTube uses a 3-stage pipeline: retrieval (candidate generation neural net from watch history), ranking (deep neural network), re-ranking (freshness, diversity, policy filters). The retrieval stage uses approximate nearest-neighbour on 800M video embeddings.'),
    ]),
  ],
}

const realTimeInference: Guide = {
  slug: 'real-time-ml-inference',
  track: 'ml',
  group: 'MLOps & Production ML',
  tier: 'Advanced',
  section: 'Section 12',
  title: 'Real-Time ML Inference',
  intro: 'Serving an ML model in production at <50 ms p99 requires model optimisation, efficient serving infrastructure, batching, and careful hardware selection. This guide covers the full serving stack.',
  outcome: 'You will design a model serving system with model optimisation (ONNX, TensorRT), dynamic batching, autoscaling, and GPU/CPU trade-off analysis.',
  labIds: [],
  chapters: [
    ch('infer-stack', 'Stack', 'Serving stack overview', 'From model to prediction.', [
      p('Request → Load Balancer → Model Server (Triton, TorchServe, BentoML) → GPU/CPU → Response. The model server handles: request batching, model versioning, health checks, metrics, and hardware abstraction.'),
      table('Model serving frameworks', ['Framework', 'Best for', 'Hardware'], [
        ['Triton Inference Server', 'Multi-framework; production GPU serving', 'GPU first'],
        ['TorchServe', 'PyTorch models; easy handler pattern', 'CPU and GPU'],
        ['BentoML', 'Flexible; supports custom preprocessing', 'CPU, GPU, cloud'],
        ['vLLM', 'LLM inference; PagedAttention for memory efficiency', 'GPU'],
        ['ONNX Runtime', 'Cross-framework optimised inference', 'CPU, GPU, Edge'],
      ]),
    ]),
    ch('infer-optim', 'Optimisation', 'Model optimisation', 'Make models faster without losing accuracy.', [
      steps(['Quantisation: fp32 → int8 (4× memory, 2–4× faster on CPU). Acceptable accuracy loss: <1% for most tasks', 'Pruning: remove weights below threshold (zero them). 50% sparse model → 50% less compute if using sparse kernels', 'Knowledge distillation: train smaller "student" model to mimic larger "teacher". Student can be 10× smaller', 'ONNX export: convert to ONNX → TensorRT optimisation (layer fusion, kernel selection) → 2–5× GPU speedup', 'Batch size tuning: larger batch → higher GPU utilisation → higher throughput; must balance with latency SLO']),
    ]),
    ch('infer-batching', 'Batching', 'Dynamic batching', 'Throughput vs latency trade-off.', [
      p('Dynamic batching: accumulate requests arriving within T ms (e.g. 5 ms) into a single batch. GPU processes batch in one forward pass. Throughput scales with batch size; latency increases by at most T ms.'),
      p('Continuous batching (for LLMs): requests join a running batch mid-inference (when other sequences complete). Higher GPU utilisation than static batching for variable-length sequences.'),
      quiz('Dynamic batching with max_wait_ms=5 is configured. A single request arrives. When is it processed?', ['Immediately', 'After 5 ms', 'After 32 requests arrive', 'Never — batch size 1 is not supported'], 1, 'Dynamic batching waits up to max_wait_ms for more requests to arrive. A lone request is processed after the timeout — it may wait up to 5 ms.'),
    ]),
    ch('infer-scaling', 'Scaling', 'GPU autoscaling', 'Right-size compute for the load.', [
      p('GPU instances are expensive ($2–8/hr). Autoscale based on: request queue depth, GPU utilisation, p99 latency. Scale up aggressively (double capacity on queue > 10); scale down slowly (wait 5 min of idle before removing a GPU to avoid cold starts).'),
      p('GPU warm-up: loading a model into GPU memory takes 30–60 seconds. Pre-warm instances; keep at least 1 spare warm at all times. Use spot/preemptible instances for training; on-demand for inference (cannot tolerate interruption).'),
    ]),
  ],
}

export const GUIDES_ML_EXTRA: Guide[] = [
  mlopsDesign,
  featureStore,
  modelRegistry,
  abTestingML,
  mlDriftDetection,
  distributedTrainingML,
  recommendationSystem,
  realTimeInference,
]
