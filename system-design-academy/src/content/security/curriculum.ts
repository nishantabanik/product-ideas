import type { Block, Chapter, Guide } from '../types'

const chapter = (id: string, tag: string, title: string, summary: string, ...blocks: Block[]): Chapter => ({ id, tag, title, summary, blocks })
const para = (text: string): Block => ({ kind: 'p', text })
const key = (text: string): Block => ({ kind: 'key', text })
const steps = (...items: string[]): Block => ({ kind: 'steps', items })
const table = (caption: string, head: string[], rows: string[][]): Block => ({ kind: 'table', caption, head, rows })
const quiz = (question: string, options: string[], answer: number, explain: string): Block => ({ kind: 'quiz', question, options, answer, explain })
const faq = (q: string, a: string): Block => ({ kind: 'faq', q, a })

const refs = {
  nistCsf: { label: 'NIST Cybersecurity Framework 2.0', url: 'https://www.nist.gov/cyberframework' },
  ssdf: { label: 'NIST Secure Software Development Framework (SP 800-218)', url: 'https://csrc.nist.gov/pubs/sp/800/218/final' },
  asvs: { label: 'OWASP Application Security Verification Standard', url: 'https://owasp.org/www-project-application-security-verification-standard/' },
  cheat: { label: 'OWASP Cheat Sheet Series', url: 'https://cheatsheetseries.owasp.org/' },
  mitre: { label: 'MITRE ATT&CK', url: 'https://attack.mitre.org/' },
  mlTop10: { label: 'OWASP Machine Learning Security Top 10', url: 'https://owasp.org/www-project-machine-learning-security-top-10/' },
  nistAi: { label: 'NIST AI Risk Management Framework', url: 'https://www.nist.gov/itl/ai-risk-management-framework' },
  genAi: { label: 'NIST AI RMF Generative AI Profile (AI 600-1)', url: 'https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence' },
  ssdfGenAi: { label: 'NIST SSDF Profile for Generative AI (SP 800-218A)', url: 'https://csrc.nist.gov/pubs/sp/800/218/a/final' },
  agentTop10: { label: 'OWASP Top 10 for Agentic Applications (2026)', url: 'https://genai.owasp.org/agentic-top-10/' },
  llmTop10: { label: 'OWASP Top 10 for LLM Applications (2026)', url: 'https://genai.owasp.org/top-10-for-llm-applications-2026/' },
  atlas: { label: 'MITRE ATLAS: Adversarial Threat Landscape for AI Systems', url: 'https://atlas.mitre.org/' },
  zeroTrust: { label: 'NIST Zero Trust Architecture (SP 800-207)', url: 'https://csrc.nist.gov/pubs/sp/800/207/final' },
  cisa: { label: 'CISA Secure by Design', url: 'https://www.cisa.gov/securebydesign' },
  slsa: { label: 'SLSA Supply-chain Levels for Software Artifacts', url: 'https://slsa.dev/' },
  cis: { label: 'CIS Benchmarks', url: 'https://www.cisecurity.org/cis-benchmarks' },
  k8s: { label: 'Kubernetes security concepts', url: 'https://kubernetes.io/docs/concepts/security/' },
}

export const SECURITY_FOUNDATIONS: Guide = {
  slug: 'security-foundations', track: 'security', group: 'Security Foundations', tier: 'Foundations', section: 'Security 01',
  title: 'Security Foundations: Assets, Threats & Controls',
  intro: 'Build a practical mental model for security before choosing products: identify what matters, where trust changes, how failures happen, and which controls reduce risk.',
  outcome: 'You will map assets and trust boundaries, distinguish threats from vulnerabilities and risk, choose proportionate controls, and explain how to verify that those controls work.',
  labIds: ['SEC0006'], references: [refs.nistCsf, refs.cisa, refs.asvs, refs.ssdf],
  chapters: [
    chapter('assets-risk', 'Model', 'Assets, threats, vulnerabilities & risk', 'Start with what needs protection and what could go wrong.',
      para('An asset is something valuable: customer records, service availability, signing keys, model weights, or the ability to deploy. A threat is a circumstance or actor that could cause harm. A vulnerability is a weakness that makes a threat more likely to succeed. Risk combines likelihood, impact, and uncertainty; it is not a scanner severity score.'),
      table('A useful first-pass risk record', ['Field', 'Question', 'Example'], [
        ['Asset', 'What value or capability is at stake?', 'Private customer support transcripts'],
        ['Threat event', 'What harmful event could occur?', 'A support user retrieves another tenant’s transcript'],
        ['Weakness', 'What condition enables it?', 'Tenant identity is accepted from a request parameter'],
        ['Impact', 'Who is harmed and how?', 'Confidentiality breach, notification and response cost'],
        ['Control and evidence', 'What reduces likelihood; how is it tested?', 'Derive tenant from authenticated identity; cross-tenant authorization tests'],
      ]),
      key('Prioritize by credible impact and exposure. A long list of unranked findings is not a threat model.'),
      quiz('A scanner reports a severe library issue in a build-only tool that is absent from production artifacts. What should happen next?', ['Deploy immediately because the scanner score is severe', 'Verify reachability and deployment context, assess impact, then prioritize a tracked response', 'Ignore all scanner findings in build tools'], 1, 'Severity is an input. Reachability, exploit preconditions, asset impact, compensating controls, and uncertainty determine the response.')
    ),
    chapter('trust-boundaries', 'Boundaries', 'Trust boundaries and data flows', 'Follow data and authority across components.',
      para('A trust boundary is where assumptions change: browser to API, one tenant to another, application to database, CI runner to cloud account, or model to a tool. Draw data flows through those boundaries and label identity, data classification, and authority. A box on an architecture diagram is not a control unless the enforcement point and failure behavior are known.'),
      steps('List identities, sensitive data, and privileged actions.', 'Draw entry points and data flows; mark each trust boundary.', 'Ask how identity and authorization are established at every crossing.', 'Record abuse cases, preventive controls, detection signals, and recovery steps.', 'Validate important assumptions with tests and operational evidence.'),
      faq('Is a private network a trust boundary?', 'It changes exposure, but it does not prove that a caller or workload is trustworthy. Authenticate and authorize requests at the service boundary too.')
    ),
    chapter('cia-properties', 'Properties', 'Confidentiality, integrity & availability', 'Security goals are system properties, not products.',
      table('Translate goals into observable requirements', ['Property', 'Failure example', 'Requirement example'], [
        ['Confidentiality', 'A user reads a different tenant’s record', 'Authorization tests deny cross-tenant reads and writes'],
        ['Integrity', 'A deployment artifact changes after approval', 'Verify signed provenance and immutable release identity'],
        ['Availability', 'Credential abuse exhausts a costly endpoint', 'Bound concurrency, rate, queue depth, and recovery time'],
      ]),
      para('Controls can compete. Stronger verification may add latency; aggressive throttling can deny legitimate users; replication may increase the number of copies to protect. State the threat, chosen balance, and residual risk instead of claiming a system is simply “secure.”'),
      quiz('A service encrypts its database but lets every authenticated employee export every tenant’s data. Which goal remains poorly protected?', ['Confidentiality', 'Integrity only', 'Availability only'], 0, 'Encryption at rest does not replace authorization. A legitimate identity can still be over-authorized.')
    ),
    chapter('identity-basics', 'Identity', 'Authentication is not authorization', 'Prove who or what is calling, then decide what it may do.',
      para('Authentication establishes an identity with some assurance. Authorization evaluates whether that identity may perform a particular action on a particular resource under current context. Login success is not a blanket grant. Use server-verified identity claims, deny by default, scope permissions to resource and action, and re-check sensitive operations where stale authorization would matter.'),
      table('Questions to ask at an authorization point', ['Dimension', 'Example'], [
        ['Subject', 'Which verified user or workload is acting?'],
        ['Action', 'Read, update, export, approve, or delete?'],
        ['Resource', 'Which record, project, model, or environment?'],
        ['Context', 'Tenant, purpose, risk, time, device, or approval?'],
        ['Evidence', 'What decision was made, under which policy version?'],
      ]),
      key('Enforce authorization where the protected operation occurs; do not rely on a hidden button or a prompt to enforce access.')
    ),
    chapter('data-crypto', 'Data', 'Encryption, hashing, encoding & key ownership', 'Choose a primitive for the property you need.',
      table('These terms are not interchangeable', ['Mechanism', 'Purpose', 'Key question'], [
        ['Encoding', 'Represent bytes in another format', 'Can anyone reverse it without a secret? Usually yes.'],
        ['Hashing', 'One-way comparison or integrity fingerprint', 'Is the algorithm and, for passwords, work factor appropriate?'],
        ['Encryption', 'Recover plaintext with controlled key access', 'Who can decrypt, rotate, revoke, and audit the key?'],
        ['Digital signature', 'Verify origin and integrity with asymmetric keys', 'How is the signer identity and trust chain verified?'],
      ]),
      para('Threat-model data across its lifecycle: collection, transport, processing, caches, logs, backups, exports, and deletion. Encryption helps against some storage and transport exposures; it does not stop an authorized application from disclosing plaintext or a compromised key holder from decrypting it.'),
      quiz('A password database needs to verify a submitted password without recovering the original. Which is the right design direction?', ['Reversible encryption with a shared application key', 'A salted, deliberately expensive password hash and safe verification', 'Base64 encoding'], 1, 'Password verification should not require plaintext recovery. Use an established password hashing scheme and defend the verifier and reset flow.')
    ),
    chapter('verify-controls', 'Practice', 'Controls need verification and ownership', 'A policy that nobody tests will drift.',
      steps('Write a requirement in testable language, including the actor and protected resource.', 'Identify the enforcement point and expected deny behavior.', 'Add automated negative tests as well as a positive test.', 'Add telemetry that can distinguish allowed, denied, and failed decisions without leaking secrets.', 'Assign an owner, review trigger, and response path for exceptions.'),
      para('A useful security review records evidence and limits: test result, policy version, scope, date, and what was not exercised. Risk acceptance must name an accountable owner and expiry or review date.'),
      faq('Does passing a checklist prove a design is secure?', 'No. It proves only that selected checks passed under their assumptions. Threats change, controls fail, and the checklist may miss important paths.')
    ),
  ],
}

export const SOFTWARE_SECURITY: Guide = {
  slug: 'software-security-engineering', track: 'security', group: 'Software Security', tier: 'Intermediate', section: 'Security 02',
  title: 'Software Security Engineering: From Design to Release',
  intro: 'Turn security requirements into design decisions, code-level boundaries, repeatable verification, and supportable releases.',
  outcome: 'You will threat-model an application, protect identity and object-level access, handle untrusted input safely, and build a release process with evidence and response ownership.',
  labIds: ['SEC0001'], references: [refs.ssdf, refs.asvs, refs.cheat, refs.slsa, refs.zeroTrust],
  chapters: [
    chapter('secure-design', 'Design', 'Threat modeling that changes the design', 'Make abuse cases concrete before implementation.',
      para('Use a lightweight, repeatable model: system purpose, assets, actors, entry points, data flows, trust boundaries, abuse cases, controls, and residual risks. STRIDE is one way to brainstorm threat categories; it is not a substitute for understanding the product, attacker capability, and business impact.'),
      steps('Sketch the simplest useful architecture and mark data classifications.', 'Enumerate unauthenticated, user, operator, service, and build identities.', 'Write abuse stories as actor + capability + target + impact.', 'Choose controls at the boundary that can enforce them consistently.', 'Turn assumptions into tests, monitoring, and an owner-reviewed decision record.'),
      quiz('A design review finds an object ID in a URL but no object ownership check. What is the missing design property?', ['TLS termination', 'Object-level authorization tied to the verified caller', 'A longer random URL'], 1, 'Opaque identifiers can reduce guessing but do not grant or enforce access rights.')
    ),
    chapter('object-authorization', 'Authorization', 'Object-level authorization and tenant isolation', 'Authorize every read and write against the caller.',
      para('Broken object-level authorization occurs when a caller can change an identifier and access a resource they do not own. Derive tenant and subject identity from verified credentials, then enforce the relationship in the service or data layer. Apply the same rule to list, search, export, background jobs, caches, and indirect references.'),
      table('Tenant isolation review', ['Path', 'Failure to look for', 'Evidence'], [
        ['Read / update / delete', 'Checking role but not object ownership', 'Cross-tenant allow/deny tests per action'],
        ['List / search / export', 'A query omits tenant scope', 'Policy-aware query tests and audit samples'],
        ['Cache', 'Tenant-independent key for protected data', 'Cache-key tests include effective authorization scope'],
        ['Async job', 'Worker trusts a user-supplied tenant field', 'Signed job context and service-side authorization'],
      ]),
      key('Every resource access needs an authorization decision. UI hiding and unpredictable IDs are not substitutes.')
    ),
    chapter('web-boundaries', 'Web', 'Browser, API and session boundaries', 'Protect state-changing actions and browser-held credentials.',
      para('A browser application has several distinct risks: stolen credentials, cross-site request forgery, cross-site scripting, unsafe redirects, and permissive cross-origin policies. Prefer framework output encoding and established session mechanisms. Secure cookies with appropriate Secure, HttpOnly, and SameSite attributes; rotate sessions after authentication changes; use CSRF defenses when ambient cookies authenticate state changes.'),
      para('For APIs, validate schemas and sizes, reject ambiguous inputs, authorize each object and action, and return errors that do not reveal internal state. CORS controls which browser origins may read responses; it is not an API authentication or authorization mechanism.'),
      faq('Does HTTPS prevent cross-site request forgery?', 'No. HTTPS protects transport. CSRF abuses a browser that automatically attaches valid credentials; use appropriate anti-CSRF and cookie controls.')
    ),
    chapter('workload-identity-mtls', 'Workloads', 'Workload identity and mutual TLS', 'Authenticate service workloads without trusting network location.',
      para('Service-to-service TLS can authenticate the server and protect traffic in transit. Mutual TLS also lets both peers present identities, but the certificate identity still needs to map to an authorization policy. A valid certificate must not automatically grant access to every endpoint, tenant, or action.'),
      steps('Give each workload a distinct, non-human identity with only the required scope.', 'Use a trusted issuer and a documented identity-to-policy mapping.', 'Automate short-lived certificate issuance, rotation, revocation, and failure handling.', 'Authorize the requested action and resource after peer authentication.', 'Test expired, unknown, mis-scoped, and unavailable-issuer cases; verify telemetry and recovery.'),
      table('What mutual TLS provides and leaves to the application', ['Provides', 'Does not provide by itself'], [
        ['Peer authentication and transport confidentiality/integrity', 'User, tenant, object, or business-action authorization'],
        ['A workload identity assertion from a trusted issuer', 'Proof that the workload or issuer is uncompromised'],
        ['A place to enforce service communication policy', 'Protection from over-broad policy or application-layer abuse'],
      ]),
      key('Authentication establishes the peer. Authorization still decides what that peer may do.'),
      faq('Does mTLS make a cluster zero trust?', 'No. It can support authenticated connections. Identity lifecycle, per-resource authorization, endpoint security, policy review, monitoring, and recovery remain necessary.')
    ),
    chapter('input-egress', 'Input & Egress', 'Validation, injection and outbound requests', 'Treat data as data at every interpreter boundary.',
      para('Input validation constrains shape, type, length, and allowed values. Context-aware output encoding and parameterized APIs prevent data from becoming executable syntax. Do not build SQL, shell, template, or query expressions by concatenating untrusted strings.'),
      para('Server-side request forgery is a design risk when a service fetches caller-influenced URLs. Prefer destination allowlists and constrained fetch services; resolve and validate addresses at connection time, restrict redirects, and apply network egress controls. A hostname check alone can be bypassed by DNS changes or redirect behavior.'),
      steps('Name every parser and interpreter the input reaches.', 'Prefer typed parameters and safe APIs over escaping strings by hand.', 'Bound payload size, recursion, time, and resource consumption.', 'Constrain outbound destinations at both application and network layers.', 'Test safe rejection behavior and log a request identifier, not secrets.')
    ),
    chapter('dependencies-releases', 'Delivery', 'Dependencies, build provenance and release gates', 'Know what you ship and how it was produced.',
      para('A dependency inventory helps answer which applications include a vulnerable package, but a scanner result is not a complete risk decision. Verify the affected version, reachable code, runtime exposure, exploit preconditions, mitigations, and a time-bound remediation plan. Pin and review dependencies; protect package and build identities; isolate runners; and avoid exposing deployment credentials to untrusted pull-request code.'),
      table('Release evidence', ['Evidence', 'What it supports', 'What it does not prove'], [
        ['SBOM', 'Components and versions in a build', 'That every component is safe or reachable'],
        ['Build provenance', 'Where and how an artifact was built', 'That the source or builder was benign'],
        ['Signature', 'Artifact integrity and signer identity', 'That the signed artifact passed every policy'],
        ['Test report', 'A defined suite passed on a defined revision', 'Absence of untested defects'],
      ]),
      key('Promote the exact artifact that was tested; rebuilding after approval breaks the evidence chain.')
    ),
    chapter('software-incident', 'Response', 'Design for detection, containment and recovery', 'Security work continues after release.',
      para('Collect security-relevant events with a stable actor, action, resource, decision, correlation ID, and timestamp. Minimize sensitive payloads and restrict log access. Define alert ownership, severity thresholds, containment authority, evidence retention, customer communication, and recovery steps before an incident.'),
      quiz('A token may have leaked into a log. What is the first safe response pattern?', ['Delete the log and continue using the token', 'Revoke or rotate the credential, preserve appropriate evidence, scope access, and prevent recurrence', 'Post the token to an internal incident channel for review'], 1, 'Treat the credential as compromised. Contain its authority, investigate access, and avoid spreading the secret further.')
    ),
  ],
}

export const ML_SECURITY: Guide = {
  slug: 'ml-security-engineering', track: 'security', group: 'ML Security', tier: 'Intermediate', section: 'Security 03',
  title: 'ML Security: Protect Data, Training and Inference',
  intro: 'Apply security engineering across the machine-learning lifecycle: datasets, pipelines, artifacts, model endpoints, and feedback loops.',
  outcome: 'You will track data and model provenance, identify poisoning and privacy risks, protect inference interfaces, and test model-specific controls without confusing security with model quality.',
  labIds: ['SEC0002'], references: [refs.mlTop10, refs.nistAi, refs.atlas, refs.ssdf],
  chapters: [
    chapter('ml-assets', 'Lifecycle', 'Map assets and trust boundaries in an ML system', 'The model is only one part of the attack surface.',
      para('Inventory raw and labeled data, feature pipelines, training code, notebooks, experiment records, model weights, registry metadata, deployment credentials, inference APIs, and feedback channels. Mark data origin, sensitivity, license, tenant, retention, and integrity expectations. A compromised data pipeline can silently alter model behavior long after training.'),
      steps('Identify dataset owners, collection purpose, and permitted use.', 'Record transformations, labels, filters, and lineage.', 'Track the code, configuration, dependencies, and compute identity used for each run.', 'Bind a promoted model version to its source data and build evidence.', 'Define who may approve promotion and roll back a model.')
    ),
    chapter('data-integrity', 'Data Integrity', 'Data poisoning, provenance and label quality', 'Protect the pipeline that teaches the model.',
      para('Training data can be maliciously altered, mislabeled, duplicated, or skewed through a compromised source or feedback channel. Establish source allowlists and provenance, validate schema and distribution changes, review high-impact label workflows, and preserve immutable dataset snapshots. Statistical anomaly checks are useful signals, not proof that data is trustworthy.'),
      table('Control and limitation', ['Control', 'Useful evidence', 'Limitation'], [
        ['Signed / versioned dataset manifest', 'Which sources and transforms contributed', 'Does not establish that the source content is truthful'],
        ['Label review and adjudication', 'Disagreement and quality trends', 'Sampling can miss rare targeted manipulation'],
        ['Distribution and duplicate checks', 'Unexpected shifts or repeated records', 'A realistic attack can remain statistically plausible'],
        ['Isolated reproducible pipeline', 'Code and identity used for a run', 'A compromised approved source can still poison inputs'],
      ]),
      faq('Can a clean validation score rule out poisoning?', 'No. Aggregate metrics can hide targeted behavior, subgroup regressions, and trigger-based backdoors. Use provenance, targeted evaluations, and independent review.')
    ),
    chapter('model-artifacts', 'Artifacts', 'Protect model artifacts and serving identities', 'A model file is executable influence, even when it is data.',
      para('Treat checkpoints, custom operators, tokenizer files, feature definitions, and inference containers as release artifacts. Accept only expected formats and trusted sources; avoid loading arbitrary serialized objects with code-execution behavior. Separate training, registry, and serving permissions. Serving identities should read only the exact approved model and required runtime secrets.'),
      steps('Record immutable artifact digest and provenance at promotion.', 'Verify signature and policy before deployment.', 'Restrict who can publish, approve, and roll back model versions.', 'Prevent inference workloads from writing to the model registry.', 'Audit model download and deployment events.')
    ),
    chapter('ml-privacy', 'Privacy', 'Privacy leakage and memorization risk', 'Training data controls and inference controls are both needed.',
      para('Models can reveal information about their training data under some conditions. Reduce exposure through data minimization, purpose and retention controls, access scoping, and privacy-aware evaluation. Differential privacy can provide formal bounds under explicit assumptions, but it affects utility and must be implemented and reported correctly. It is not a universal privacy switch.'),
      para('Protect training data, embeddings, feature stores, prompts, outputs, and logs with consistent identity and retention policies. Test for unintended disclosure using representative and adversarial evaluations, then monitor access and output pathways in production.'),
      quiz('Which statement about a privacy technique is most defensible?', ['Differential privacy guarantees that no individual can ever be inferred', 'A stated privacy guarantee depends on the mechanism, parameters, composition, and threat model', 'Deleting the source dataset removes all information from already-trained models'], 1, 'Formal guarantees are parameterized and scoped. Training, release, access, and deletion decisions still require a lifecycle plan.')
    ),
    chapter('ml-inference', 'Inference', 'Secure model-serving APIs', 'Treat inference as a public or partner-facing API.',
      para('Authenticate callers, authorize model and tenant access, validate schemas and content types, bound request size and compute, and isolate tenants in caches and feature lookups. Rate-limit by identity and cost, not only raw IP. Protect model endpoints against enumeration and abusive extraction while preserving legitimate use. Keep error messages and telemetry from exposing prompts, features, or sensitive outputs.'),
      table('Abuse case to control', ['Abuse case', 'Layered response'], [
        ['Credential stuffing', 'Strong identity, anomaly detection, throttling, recovery protection'],
        ['Model extraction', 'Scoped access, quotas, output minimization, monitoring and response'],
        ['Feature leakage', 'Authorization on feature lookup, tenant-aware keys, data minimization'],
        ['Resource exhaustion', 'Input bounds, concurrency caps, deadlines, queue limits, cost alerts'],
      ])
    ),
    chapter('ml-security-eval', 'Evaluation', 'Test model security as a lifecycle gate', 'Use scenario-specific evaluation and measure uncertainty.',
      para('Create a test set that maps to a threat model: unauthorized data access, poisoned-source effects, sensitive output exposure, artifact substitution, and inference abuse. Include expected safe behavior, false-positive cost, representative subgroups, and a reproducible model/data version. Red-team results should drive fixes and regression tests, not become a one-time badge.'),
      key('Security evaluations test selected behaviors under selected conditions. They do not prove a model or pipeline is safe.'),
      steps('State assets, adversary capability, and unacceptable outcomes.', 'Build authorized test fixtures with known provenance.', 'Measure both attack success and legitimate-task degradation.', 'Gate promotion on risk thresholds and human review for uncertain results.', 'Monitor drift and incidents; update the test suite as the system changes.')
    ),
  ],
}

export const LLM_SECURITY: Guide = {
  slug: 'llm-genai-security-engineering', track: 'security', group: 'LLM & GenAI Security', tier: 'Advanced', section: 'Security 04',
  title: 'LLM & GenAI Security: Boundaries, Retrieval and Evaluation',
  intro: 'Secure generative systems by controlling data flows and authority around the model—not by assuming a prompt can enforce policy.',
  outcome: 'You will model LLM trust boundaries, authorize retrieval before context construction, constrain tools, protect sensitive information, and evaluate defenses against realistic failure cases.',
  labIds: ['SEC0003'], references: [refs.llmTop10, refs.genAi, refs.nistAi, refs.atlas],
  chapters: [
    chapter('llm-threat-model', 'Threat Model', 'Map the LLM data and authority flow', 'Prompts, retrieved content, tools and outputs cross different trust boundaries.',
      para('Trace user input, system policy, retrieved documents, memory, model provider, tools, output filters, logs, and downstream actions. Classify each source as instruction, untrusted data, or authority. Ask what crosses tenant boundaries, what leaves your environment, who can invoke tools, and how a result becomes an irreversible action.'),
      table('Boundary questions', ['Boundary', 'Review question'], [
        ['User to model', 'Can caller input expose secrets or consume unbounded resources?'],
        ['Retriever to context', 'Is access checked before a document enters model context?'],
        ['Model to tool', 'Does the server independently authorize the proposed action?'],
        ['Model to user', 'Can output disclose another user’s data or make unsupported claims?'],
        ['Application to provider', 'What data, retention, training, residency and subprocessors apply?'],
      ]),
      key('The model can propose. Trusted application code must decide and enforce access.')
    ),
    chapter('llm-injection', 'Untrusted Input', 'Prompt injection and instruction-data separation', 'A model may follow malicious instructions embedded in content it reads.',
      para('Prompt injection can arrive directly from a user or indirectly through a web page, document, email, image, or tool result. Delimiters and system prompts can improve clarity but do not create a security boundary: the model still processes the content in one context. Treat retrieved material as untrusted data, limit what actions are possible, and verify authorization outside the model.'),
      steps('Mark sources and trust levels in the application data model.', 'Prevent untrusted content from changing tool permissions or policy.', 'Give the model the narrowest necessary tool set for the task.', 'Require server-side checks for every sensitive read and write.', 'Add human approval for consequential actions; provide a safe refusal path.', 'Test indirect injection through each supported content type and integration.'),
      faq('Can an input classifier stop all prompt injection?', 'No. Detection can reduce some risk but has false negatives and false positives. Capability limits and independent authorization remain essential.')
    ),
    chapter('rag-acl', 'Retrieval', 'Authorization before retrieval and ranking', 'Do not retrieve private documents and hope the model hides them.',
      para('A secure RAG path resolves the caller identity, determines authorized collections and records, applies access filters in the retrieval layer before ranking, and carries provenance through generation. Re-check permission when returning citations or fetching the source. Cache keys and conversation memory must include effective authorization scope or the authorization-policy version.'),
      table('RAG failure review', ['Failure', 'Safer design question'], [
        ['Cross-tenant nearest neighbor', 'Is the ACL filter enforced before candidate documents are returned?'],
        ['Stale permission', 'How quickly do revoked roles or document ACLs affect retrieval and caches?'],
        ['Citation side channel', 'Can a title, snippet, or URL reveal a protected record?'],
        ['Over-broad index identity', 'Does the indexing service accidentally grant users its own broad access?'],
      ]),
      quiz('Where should a private-document ACL normally be applied?', ['Only in the prompt after all matches are retrieved', 'In the trusted retrieval path before unauthorized candidates reach model context', 'Only when the user clicks a citation'], 1, 'Filtering before context construction reduces exposure to the model, logs, traces and downstream tools.')
    ),
    chapter('llm-tools', 'Tools', 'Tool calls need ordinary application authorization', 'Schema validity is not permission.',
      para('Validate tool arguments against a strict schema, then independently authorize the subject, action, and target resource. Use narrow operations instead of a generic SQL, shell, or URL-fetch tool. Treat model-produced arguments as untrusted. Enforce quotas, deadlines, idempotency, and policy at the tool service. Do not let a prompt or model-generated role decide whether a caller may act.'),
      steps('Expose only tools required for the current user task.', 'Derive caller identity from a trusted server-side context.', 'Authorize every target and field at the tool boundary.', 'Make destructive actions explicit, reviewable, and reversible where possible.', 'Log the policy decision and action identifier without storing unnecessary prompt content.')
    ),
    chapter('llm-data-protection', 'Data Protection', 'Secrets, personal data and provider boundaries', 'Keep secrets out of prompts and logs by construction.',
      para('A system prompt is not a secret store. Keep API keys, credentials, signing material, and unrestricted internal instructions out of model context. Minimize personal and confidential data before sending it to a model provider; document provider retention, training use, residency, and deletion behavior. Redact logs carefully while retaining enough metadata to investigate abuse.'),
      para('Output filters may catch known patterns but cannot guarantee that sensitive content will never be regenerated. Use access controls on source data, minimize what the model can see, restrict output destinations, and monitor for anomalous extraction behavior.'),
      faq('If an LLM provider contract says inputs are not used for training, is data protection complete?', 'No. You still need to assess retention, access, location, subprocessors, incident obligations, data minimization, and your own logs and caches.')
    ),
    chapter('llm-evaluation', 'Assurance', 'Evaluate controls and make limits explicit', 'Test the whole system, including integration and authorization.',
      para('Build an evaluation matrix across attack path, control, expected behavior, false-positive cost, and evidence. Include direct and indirect injection, retrieval authorization, sensitive output, tool misuse, tenant isolation, denial of service, and unsafe fallback. Test under the exact deployment configuration and model version; provider/model changes can alter behavior.'),
      key('Do not report “zero prompt injections” as a universal guarantee. Report scope, test corpus, model/version, pass criteria, known gaps, and residual risk.'),
      steps('Create benign and adversarial cases from the system threat model.', 'Check data access and side effects at the trusted service boundary.', 'Measure task quality as well as security refusal behavior.', 'Re-run after changing model, prompt, retriever, tools, or policy.', 'Use findings to narrow authority and improve regression coverage.')
    ),
  ],
}

export const AGENTIC_SECURITY: Guide = {
  slug: 'agentic-ai-security-engineering', track: 'security', group: 'Agentic AI Security', tier: 'Advanced', section: 'Security 05',
  title: 'Agentic AI Security: Authority, Tools and Human Control',
  intro: 'An agent combines probabilistic planning with real tools and persistent state. Secure the actions and identities around it, even when its reasoning is wrong or manipulated.',
  outcome: 'You will constrain agent authority, isolate tools, make approvals meaningful, protect delegated identity, and test the complete action lifecycle.',
  labIds: ['SEC0007'], references: [refs.atlas, refs.llmTop10, refs.agentTop10, refs.nistAi, refs.cisa],
  chapters: [
    chapter('agent-authority', 'Authority', 'Model agent identity and delegated permissions', 'The agent should never receive more authority than its task needs.',
      para('Distinguish the human requester, agent runtime, tool service, and target resource identities. Avoid sharing a broad service credential across users or tasks. Prefer short-lived, task-scoped delegation with an explicit audience, resource scope, expiry, and revocation path. The tool service must bind the action to the original caller and independently authorize it.'),
      table('Agent action tiers', ['Tier', 'Examples', 'Default control'], [
        ['Read', 'Search an approved knowledge base', 'Caller-scoped retrieval and audit'],
        ['Reversible write', 'Create a draft or internal note', 'Narrow tool, idempotency and undo path'],
        ['External side effect', 'Send a message, change access, deploy', 'Explicit policy check and appropriate human review'],
        ['Destructive / high impact', 'Delete records, transfer funds, revoke access', 'Deny by default; strong approval and independent verification'],
      ]),
      key('A model choosing a tool is not an authorization decision. Enforce policy at the tool and resource boundaries.')
    ),
    chapter('agent-tool-contracts', 'Tools', 'Design narrow, typed and isolated tools', 'Reduce what a compromised or confused agent can do.',
      para('Use purpose-specific tools with explicit schemas and small argument surfaces. A `read_order(order_id)` operation is safer to reason about than a generic database query tool. Validate inputs, bind tenant and user context outside model-controlled arguments, enforce outbound network policy, and place risky computation in isolated workers with resource limits.'),
      steps('Create a tool inventory with owner, data access, side effects, and identity.', 'Split read and write capabilities; avoid ambient credentials.', 'Allowlist tools by task and user policy before the model sees the catalog.', 'Enforce argument, target, rate, and egress policy inside the service.', 'Test denial, timeout, malformed output, retry and duplicate-action behavior.'),
      quiz('A model emits valid JSON for `delete_account`. What must the tool still do?', ['Trust the schema and execute', 'Authenticate the caller and authorize that exact action on that exact account', 'Ask the model whether the action is safe'], 1, 'Schemas validate shape. They do not establish caller identity, intent, or permission.')
    ),
    chapter('agent-untrusted', 'Untrusted Content', 'Indirect injection across tools and memory', 'Agent observations are data, not policy.',
      para('Search results, emails, issue comments, files, browser pages, and MCP resources may contain adversarial instructions. Preserve provenance and distinguish observations from trusted policy in application state. Do not allow text from a tool result to add tools, change identity, or bypass a permission check. Memory must retain source, tenant, purpose, and expiry so stale or cross-user information does not become trusted context.'),
      para('Filters can detect known patterns but are not reliable isolation boundaries. Design for a successful manipulation attempt: restrict capabilities, keep secrets out of context, authorize server-side, and require review for material side effects.'),
      faq('Does labeling a retrieved passage “untrusted” prevent the model following it?', 'No. Labels can help the model interpret context, but they do not enforce permissions or guarantee instruction hierarchy.')
    ),
    chapter('agent-approval', 'Human Control', 'Approvals that are specific, informed and bound', 'A confirmation prompt must approve the actual action—not a vague plan.',
      para('An approval record should bind to the exact actor, action, target, arguments, policy version, and expiry. If any material detail changes, require a new approval. Present the reviewer with the proposed effect and relevant context; support reject and cancel; protect against replay; record the decision; and fail closed on timeout or unavailable approval service.'),
      steps('Classify actions by impact and reversibility.', 'Pause before the side effect, not after it.', 'Show exact target and payload to the reviewer.', 'Bind approval to an immutable action digest and short expiry.', 'Re-authorize at execution time and record outcome.', 'Provide emergency cancellation and recovery procedures.')
    ),
    chapter('agent-protocols', 'Integration', 'MCP and third-party tool trust', 'Protocol typing does not make a server trustworthy.',
      para('Treat each tool server as a separate supplier and identity boundary. Verify its publisher and version, requested scopes, network destinations, data handling, update path, and runtime isolation. Do not expose host files, environment secrets, or broad network access by default. Human consent is useful only when the requested capability is understandable and narrow.'),
      table('Integration review', ['Area', 'Evidence to require'], [
        ['Identity', 'How users and workloads authenticate; token audience and scope'],
        ['Permissions', 'Exact tools and resources; read/write separation'],
        ['Runtime', 'Process/container isolation, filesystem and egress restrictions'],
        ['Supply chain', 'Version pinning, provenance, update and revocation process'],
        ['Operations', 'Audit events, incident contact, data retention and disable procedure'],
      ])
    ),
    chapter('agent-assurance', 'Assurance', 'Bound loops, monitor actions and recover', 'Agents need operational limits as well as safety evaluation.',
      para('Set maximum steps, wall time, token and tool budgets; stop on repeated failures; and make retries idempotent. Record task ID, model and policy version, tool identity, authorization result, approval, and side-effect outcome. Keep secrets and unnecessary user content out of traces. Define how to disable a tool, revoke delegated credentials, halt a run, and reconcile partial effects.'),
      key('Measure unsafe action attempts and prevented side effects separately from task completion. A high success rate is not a security metric.'),
      steps('Use scoped synthetic identities in adversarial tests.', 'Test cross-tenant requests, replay, stale approvals and tool outages.', 'Verify action caps and cancellation under load.', 'Reconcile external side effects after partial failure.', 'Review incidents and update policies, tests and tool permissions.')
    ),
  ],
}

export const CLOUD_SECURITY: Guide = {
  slug: 'cloud-platform-security-engineering', track: 'security', group: 'Cloud & Platform Security', tier: 'Advanced', section: 'Security 06',
  title: 'Cloud & Platform Security: Identity, Workloads and Recovery',
  intro: 'Build cloud security from identity and workload boundaries, then verify policy, delivery, detection and recovery across the platform.',
  outcome: 'You will design short-lived workload identity, least privilege, policy-as-code, secure cluster boundaries, protected delivery pipelines, and actionable incident response.',
  labIds: ['SEC0004'], references: [refs.zeroTrust, refs.cis, refs.k8s, refs.cisa, refs.slsa],
  chapters: [
    chapter('cloud-identity', 'Identity', 'Zero trust and workload identity', 'Make every access request explicit and scoped.',
      para('Zero trust is a set of architectural principles, not a product or a claim that a network has no value. Authenticate and authorize each relevant access based on identity, resource, policy, and context. For workloads, replace static cloud keys with workload identity federation or platform-managed short-lived credentials where supported. Scope role assignments to the smallest resource and action set, and test revocation.'),
      table('Identity control review', ['Control', 'Design question'], [
        ['Human federation', 'Can workforce access be centrally authenticated, reviewed and removed?'],
        ['Workload identity', 'Can a workload obtain only short-lived credentials for its intended audience?'],
        ['Privilege separation', 'Are deploy, runtime, audit and break-glass duties distinct?'],
        ['Policy boundary', 'Can organization policy prevent risky changes, not merely alert afterward?'],
        ['Evidence', 'Are grants, assumptions and denied actions observable and attributable?'],
      ]),
      key('Network location can inform risk; it must not be the only proof of identity or authorization.')
    ),
    chapter('cloud-secrets', 'Secrets', 'Secrets and key lifecycle', 'Protect creation, access, use, rotation and recovery.',
      para('Keep credentials out of source, images, plans, logs, and broad environment dumps. Prefer managed identity over a stored secret. Where a secret is unavoidable, use a managed store with narrow read policies, rotation ownership, audit, and a tested revocation path. Encryption key design includes separation of duties, key policy, versioning, backup, deletion protection, and recovery—not just choosing a cipher.'),
      steps('Inventory secrets, keys and certificates with an owner and purpose.', 'Remove static credentials where federation or managed identity works.', 'Scope secret reads to the workload and environment.', 'Rotate credentials and test revocation without exposing values.', 'Alert on unusual access; protect audit records separately.')
    ),
    chapter('cloud-network', 'Network', 'Network segmentation and controlled egress', 'Private addressing reduces exposure but does not replace service authorization.',
      para('Separate public ingress, application, data and management paths according to threat and operational needs. Use explicit ingress and egress policy, private service access where appropriate, DNS controls, and a documented path for administration. Validate actual routes and firewall behavior; a “private” label may still allow broad peer access or unintended outbound connectivity.'),
      faq('Does putting a database in a private subnet prevent data theft?', 'No. It reduces direct reachability. An over-privileged application, compromised identity, or allowed egress path may still expose data.')
    ),
    chapter('cloud-policy', 'Governance', 'Policy as code and configuration drift', 'Prevent unsafe states and detect what prevention misses.',
      para('Use organization-level guardrails for invariants, workload policies for approved variation, and continuous posture monitoring for drift. Test policy in report mode against representative workloads before enforcement; document exceptions with owner, compensating controls, and expiry. A passing IaC scan does not prove runtime state matches the reviewed plan.'),
      table('Policy lifecycle', ['Stage', 'Practice'], [
        ['Author', 'Version and review policy with threat rationale and owner'],
        ['Test', 'Positive, negative and exception cases in CI'],
        ['Deploy', 'Roll out progressively with an explicit rollback plan'],
        ['Observe', 'Detect drift, bypass attempts and policy false positives'],
        ['Retire', 'Remove stale exceptions and obsolete controls'],
      ])
    ),
    chapter('cloud-workloads', 'Workloads', 'Kubernetes and container boundaries', 'Treat the control plane, nodes, workloads and supply chain as separate surfaces.',
      para('Harden control-plane access; use namespace and workload isolation deliberately; run as non-root where possible; minimize Linux capabilities; restrict host mounts; apply network policy; and use admission controls for required security settings. Images should be minimal, scanned, signed or provenance-verified according to policy, and pulled from controlled registries. A cluster boundary does not automatically isolate a hostile workload.'),
      para('Use service accounts with narrow permissions, short-lived credentials, secret stores, resource limits, and auditable break-glass access. Test the effective policy and runtime configuration rather than relying only on chart defaults.')
    ),
    chapter('cloud-delivery', 'Delivery', 'Protect the infrastructure delivery pipeline', 'A pipeline with production authority is part of the production attack surface.',
      para('Isolate build and deployment identities, restrict who can change workflow definitions, pin or verify third-party actions, and do not send deployment secrets to untrusted pull requests. Separate plan and apply authority where practical; require review of the exact change and bind approval to the artifact and target. Protect Terraform state as sensitive data and treat state access as privileged.'),
      steps('Use short-lived federated credentials with repository and environment claims.', 'Separate untrusted test jobs from privileged deployment jobs.', 'Verify provenance and policy on the exact artifact being promoted.', 'Protect state, lock changes, and restrict state readers.', 'Record approvals and cloud-side changes in independently controlled audit storage.')
    ),
    chapter('cloud-detect-recover', 'Operations', 'Detection, incident response and recovery', 'A control is incomplete without a response path.',
      para('Centralize identity, control-plane, network and workload events with clear ownership and retention. Alert on high-signal behavior such as privilege escalation, unusual credential use, disabled logging, public exposure, or unexpected data movement. Define containment authority and practice credential revocation, workload isolation, forensic preservation, restore validation, and customer communication.'),
      quiz('A region is healthy but an administrator credential is suspected compromised. Which priority is most appropriate?', ['Wait for availability impact before acting', 'Contain the identity and preserve evidence while maintaining safe service access', 'Delete all audit logs to limit exposure'], 1, 'Security incident response must contain the suspected authority and preserve evidence without destroying the ability to operate safely.')
    ),
  ],
}

export const SECURITY_ENGINEERING: Guide = {
  slug: 'security-engineering-assurance', track: 'security', group: 'Security Engineering & Assurance', tier: 'Expert', section: 'Security 07',
  title: 'Security Engineering & Assurance: Measure, Respond, Improve',
  intro: 'Connect security controls to accountable risk decisions, evidence, incident readiness, and continuous improvement across a product lifecycle.',
  outcome: 'You will build a measurable control loop, separate prevention from detection and recovery, assess evidence limits, and prioritize remediation by risk.',
  labIds: ['SEC0005'], references: [refs.nistCsf, refs.ssdf, refs.cisa, refs.mitre],
  chapters: [
    chapter('assurance-model', 'Assurance', 'Security assurance is a claim with scope', 'Say exactly what was tested and what remains unknown.',
      para('An assurance claim names the system version, boundary, threat assumptions, controls, evidence, test date, known exceptions, and accountable owner. “Compliant,” “encrypted,” or “zero trust” without scope and evidence is not a useful engineering conclusion. Combine design review, code analysis, configuration checks, runtime evidence, and operational exercises.'),
      table('Evidence strength depends on the claim', ['Claim', 'Useful evidence', 'Important limitation'], [
        ['Access is tenant-scoped', 'Negative tests plus data-layer policy verification', 'Test coverage may omit an access path'],
        ['Build is traceable', 'Signed provenance tied to artifact digest', 'Trusted builder or source can still be compromised'],
        ['Recovery target is met', 'Observed restore exercise with measured timing', 'One exercise does not cover every failure mode'],
      ])
    ),
    chapter('security-metrics', 'Metrics', 'Measure outcomes, not security theater', 'Prefer risk and response measures over activity counts.',
      para('Useful measures describe exposure and response: critical asset coverage, time to revoke a compromised credential, age and reachability of exploitable dependencies, tested restore success, authorization regression coverage, or time to contain a high-impact incident. Interpret metrics with denominators and scope. A rising finding count may mean better detection rather than worsening security.'),
      faq('Is “number of vulnerabilities closed” a security outcome?', 'It is an activity measure. Pair it with severity, exploitability, exposure time, affected asset criticality, recurrence, and remaining risk.')
    ),
    chapter('incident-practice', 'Practice', 'Exercise response before an incident', 'Run realistic, authorized exercises with learning goals.',
      steps('Choose a bounded scenario and define participants, safety rules, and stop conditions.', 'Exercise communication, containment authority, evidence handling, and service continuity.', 'Measure time to detect, decide, contain, and restore—not only time to complete a checklist.', 'Record assumptions and decisions without blaming individuals.', 'Track corrective actions to a verified close and schedule a retest.'),
      para('Tabletop exercises test decision-making; technical simulations test systems. Neither replaces the other. Preserve production safety, authorization, privacy, and an explicit rollback plan.')
    ),
    chapter('risk-exceptions', 'Governance', 'Exceptions and residual-risk ownership', 'Temporary exceptions need explicit boundaries and expiry.',
      para('Record the requirement, affected assets, threat and impact, compensating controls, expiry, review date, owner, and approver. Reassess after material system changes or new evidence. If an exception has no owner or review date, it tends to become permanent undocumented policy.'),
      quiz('A compensating control fails during an active exception. What should happen?', ['Keep the exception until its original expiry', 'Reassess and contain the exposure now; notify the accountable owner and restore the required control or approve a new bounded decision', 'Silently extend the exception'], 1, 'Risk decisions respond to changed evidence; expiry dates are not permission to ignore an active failure.')
    ),
  ],
}

export const AUTHORED_SECURITY_GUIDES: Guide[] = [
  SECURITY_FOUNDATIONS,
  SOFTWARE_SECURITY,
  ML_SECURITY,
  LLM_SECURITY,
  AGENTIC_SECURITY,
  CLOUD_SECURITY,
  SECURITY_ENGINEERING,
]
