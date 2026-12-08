// The first option is correct. The curriculum rotates choices when building the quiz.
export const storyChecks: Record<string, [question: string, options: [string, string, string], explanation: string]> = {
  'sw-runtime-boundaries': [
    'Why can one large video upload strain a running program?',
    ['Keeping the whole video in memory uses space while the upload is active', 'Saving the source file gives it more memory', 'A successful build reserves room for every upload'],
    'A running process has a limited amount of memory. Reading and processing smaller chunks can reduce how much it holds at once.',
  ],
  'sw-storage-indexes': [
    'Why can a database skip an index even when the query mentions an indexed field?',
    ['Reading most rows may cost less with a table scan', 'An index only works on empty tables', 'An index is used only when a query writes data'],
    'An index helps most when it can skip enough work. If the query needs most rows, reading the table directly may be cheaper.',
  ],
  'sw-messaging-delivery': [
    'An order message arrives again after the receipt was sent. What should the worker check?',
    ['Whether this message already produced that receipt', 'Whether the message arrived before midnight', 'Whether the customer has another open order'],
    'A retry can carry the same message. A durable record of the effect helps the worker avoid sending a second receipt.',
  ],
  'sw-consensus-failure-detection': [
    'A delayed write reaches storage carrying token 7. Storage has already accepted token 8. What should happen?',
    ['Reject token 7 as stale', 'Accept token 7 because it was issued first', 'Wait for a heartbeat before comparing tokens'],
    'Storage enforces the fence by rejecting a token older than the highest one it has accepted.',
  ],
  'ml-learning-paradigms': [
    'The support team has examples of tickets that people already labeled. Which approach learns directly from those labels?',
    ['Supervised learning', 'Clustering without labels', 'Learning only from rewards in a simulator'],
    'Supervised learning uses known answers, such as a label on each ticket, to learn how to handle new examples.',
  ],
  'ml-model-families': [
    'What makes a comparison between the delivery tree and forest fairer?',
    ['Compare them on the same held-out cases with the same measure', 'Let each model choose its best test cases', 'Pick the one that fits its training rows most closely'],
    'The same unseen cases and scoring rules let you compare models without changing the test in their favor.',
  ],
  'ml-ranking-recommendation': [
    'Why is a click on the home shelf weak evidence that a video was a good suggestion?',
    ['Position affects what people see and click', 'Every visitor sees all available videos', 'Clicks always measure hours watched'],
    'The system decides which videos get seen. Its own placement choices shape the clicks it later learns from.',
  ],
  'ml-causal-experimentation': [
    'The new ranking and an email campaign start together. How can the shop separate the ranking effect?',
    ['Randomly show old or new ranking to visitors during the same period', 'Compare only the week before and the week after', 'Give the new version only to people who clicked the email'],
    'Random assignment during the same period helps make the groups comparable, while a before-and-after comparison mixes both changes.',
  ],
  'llm-transformer-details': [
    'What does a key-value cache save while the model adds new text?',
    ['Attention information already computed for earlier tokens', 'A copy of every possible answer', 'The correct meaning of each word'],
    'The cache lets the model reuse work on earlier tokens. It saves computation at the cost of memory.',
  ],
  'llm-evaluation-system': [
    'A new model sounds smoother but misses answers the old version got right. What should catch that before release?',
    ['A repeatable test with known cases and scoring criteria', 'A check that the reply is longer', 'A vote on which model name sounds better'],
    'A fixed evaluation set and rubric let the team spot lost behavior even when the prose reads well.',
  ],
  'llm-context-engineering': [
    'The text budget is almost full. What should the assistant keep before adding old chat?',
    ['The current task, essential instructions, and relevant facts', 'The oldest text regardless of relevance', 'Several copies of each retrieved document'],
    'The model can use only what fits in its input, so prioritize what the current decision depends on.',
  ],
  'llm-training-adaptation': [
    'An adapter improves billing summaries but worsens other support summaries. What did the billing-only score miss?',
    ['How the model performs on other ticket types', 'Whether the adapter contains a file name', 'Whether billing tickets have text'],
    'Test across the kinds of tickets the model will handle before deciding that an adaptation helps overall.',
  ],
  'agentic-state-and-context': [
    'The trip chat says “hotel booked,” but the booking record shows no confirmation. What should the agent rely on?',
    ['The booking record, and verify any uncertainty with the booking service', 'The chat summary because it is shorter', 'The last sentence the assistant said'],
    'A chat summary describes the task. The durable booking record is evidence of what actually happened.',
  ],
  'agentic-durable-execution': [
    'A rollout request was sent just before a crash. What should the restarted agent do first?',
    ['Check whether the rollout already started before repeating the request', 'Start the rollout again because the log is incomplete', 'Assume the rollout finished and report success'],
    'A crash can happen between the external action and saving progress. Recovery must account for both possibilities.',
  ],
  'agentic-evaluation-tracing': [
    'A trace looks clean, but the ticket landed in the wrong project. Which check would catch it?',
    ['Check the actual project recorded on the created ticket', 'Count how many tool calls finished', 'Check that the assistant said “done”'],
    'A trace shows the steps taken. A check on the resulting ticket tells you whether those steps completed the task correctly.',
  ],
  'agentic-coordination-patterns': [
    'Three research assistants agree after reading the same article. What does their agreement establish?',
    ['They share a source; agreement alone does not independently confirm the claim', 'The claim has three independent sources', 'A single assistant would necessarily be wrong'],
    'Repeating one source creates agreement without adding independent evidence.',
  ],
  'cloud-networking-path': [
    'The route to the order database exists, but its firewall refuses the app. What does the route prove?',
    ['There is a path; the policy still decides whether traffic may pass', 'The firewall must permit every connection', 'The app can read any order once the route exists'],
    'Routes direct traffic. Firewall rules decide whether that traffic is allowed.',
  ],
  'cloud-kubernetes-control-loops': [
    'Kubernetes has started a replacement Pod, but it is not Ready. Should the Service normally send it traffic?',
    ['Wait for it to be Ready', 'Send traffic as soon as the Pod is created', 'Send traffic once the scheduler has picked a node'],
    'Being scheduled or running is not the same as being ready to receive requests.',
  ],
  'cloud-iac-state-modules': [
    'Two pipelines share the same Terraform state. What prevents them from applying changes against that state at the same time?',
    ['State locking with a backend that supports it', 'Giving both plans the same file name', 'Asking both pipelines to run twice'],
    'A state lock serializes operations that could otherwise overwrite or race with each other.',
  ],
  'cloud-platform-product': [
    'More teams adopt the new service template. What else should the platform team measure?',
    ['Whether teams can ship and operate services more easily', 'Only how many template files exist', 'Whether every team uses the same service name'],
    'Adoption shows use. Outcomes such as time to launch and support burden show whether the template helps.',
  ],
  'sec-identity-authz': [
    'Mateo has a valid token with invoice-read permission. What must the service still check?',
    ['Whether Mateo is allowed to see this invoice', 'Whether the invoice number is even', 'Whether the token was displayed in the browser'],
    'Permission to request invoices does not establish access to a specific invoice. Check the relationship to that record.',
  ],
  'sec-data-protection': [
    'Maya deletes her account. Why does the team still need a retention rule for backups?',
    ['Older backups may still contain her data', 'Deleting a live row immediately edits every backup', 'Backups cannot contain personal information'],
    'Backup copies follow a separate lifecycle. Retention and restore procedures account for copies outside the live database.',
  ],
  'sec-supply-chain-assurance': [
    'A release image has a valid signature. What should the release gate still check?',
    ['Whether it came from an approved builder and meets release policy', 'Whether the signature makes its dependencies safe', 'Whether its tag has the most recent-looking date'],
    'A signature helps verify integrity and origin. Build provenance and other release checks supply additional evidence.',
  ],
  'sec-detection-engineering': [
    'A region stops sending audit events. The alert stays quiet. What does that tell the response team?',
    ['Coverage is missing, so silence does not establish that nothing happened', 'Every request was safe', 'The alert rule no longer needs testing'],
    'A detection can only evaluate the evidence it receives. Monitor delivery of that evidence as well as the alert itself.',
  ],
}
