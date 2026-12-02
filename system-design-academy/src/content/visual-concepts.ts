type Signal = 'work' | 'ok' | 'warn'
type NodeKind = 'file' | 'process' | 'memory' | 'client' | 'service' | 'store'

export interface VisualNode {
  id: string
  label: string
  kind: NodeKind
  x: number
  y: number
}

interface Scene {
  states: Record<string, string>
  flows: { from: string; to: string; label: string; signal: Signal; blocked: boolean }[]
  metrics: [label: string, value: string][]
}

export interface VisualStep extends Scene {
  chapterId: 'understand' | 'mechanism' | 'apply' | 'analysis' | 'check'
  label: string
  title: string
  tag: string
  paragraphs: string[]
  takeaway: string
  alternate?: Scene & { option: string; baseline: string; takeaway: string }
}

interface VisualConcept {
  summary: string
  nodes: VisualNode[]
  steps: VisualStep[]
}

const flow = (from: string, to: string, label: string, signal: Signal = 'work', blocked = false) => ({ from, to, label, signal, blocked })

export const VISUAL_CONCEPTS: Partial<Record<string, VisualConcept>> = {
  'sw-program': {
    summary: 'Follow a weather command from a file on disk to a running process, then replay what happens when startup fails.',
    nodes: [
      { id: 'shell', label: 'Shell', kind: 'client', x: 120, y: 145 },
      { id: 'file', label: 'weather.js', kind: 'file', x: 120, y: 320 },
      { id: 'process', label: 'Node process', kind: 'process', x: 350, y: 235 },
      { id: 'memory', label: 'Process memory', kind: 'memory', x: 590, y: 140 },
      { id: 'service', label: 'Weather API', kind: 'service', x: 590, y: 325 },
    ],
    steps: [
      {
        chapterId: 'understand', label: 'Start with a file', title: 'The file exists. Nothing is running yet.', tag: 'Mental model',
        paragraphs: ['You have a JavaScript file named weather.js. It contains instructions for looking up a city, reading the response, and printing a forecast. On disk, those instructions are just bytes. The file has no execution state and is not doing work.', 'A build can bundle source and dependencies into an artifact. This example uses a JavaScript file directly; the Node runtime loads it and executes it.'],
        takeaway: 'A program is the instructions. A process is one running instance of them.',
        states: { file: 'Stored on disk', shell: 'Waiting for input' },
        flows: [], metrics: [['Processes', '0'], ['Input', 'Not supplied'], ['Output', 'None']],
      },
      {
        chapterId: 'mechanism', label: 'Launch Node', title: 'The OS creates a process', tag: 'Trace',
        paragraphs: ['Run node weather.js Oslo. The shell asks the operating system to start Node with the script and city as arguments. The OS gives the process a PID, an address space and standard input, output and error streams.', 'Node loads the script and dependencies. Its runtime puts live values in memory, and the OS schedules its threads to execute on the CPU. Two launches of the same script have separate process state.'],
        takeaway: 'The runtime executes the code; the operating system provides and manages the resources.',
        states: { shell: 'node weather.js Oslo', file: 'Script loaded', process: 'PID 8421 · example', memory: 'Arguments + state' },
        flows: [flow('shell', 'process', 'launch + args'), flow('file', 'process', 'load script'), flow('process', 'memory', 'store state')],
        metrics: [['Processes', '1'], ['Input', 'Oslo'], ['Execution', 'Running']],
      },
      {
        chapterId: 'apply', label: 'Handle I/O', title: 'The process waits for input from the network', tag: 'Worked example',
        paragraphs: ['The process reads its configuration and sends a request for Oslo. The OS handles the socket while the response is in flight. Node can handle other ready work while waiting for this asynchronous I/O.', 'When a response arrives, the process checks it, parses the data and writes the forecast to stdout. On a timeout, it can report an error to stderr rather than waiting indefinitely.'],
        takeaway: 'A delay can come from the network or a dependency even when your process is not busy executing code.',
        states: { shell: 'stdout: Oslo, 8°C', process: 'Fetch → parse → print', memory: 'Forecast in memory', service: '200 · forecast JSON' },
        flows: [flow('process', 'service', 'GET Oslo'), flow('service', 'process', '200 JSON', 'ok'), flow('process', 'shell', 'stdout', 'ok')],
        metrics: [['Dependency', 'Weather API'], ['Result', '200 OK'], ['Output', 'Oslo, 8°C']],
      },
      {
        chapterId: 'analysis', label: 'Change the environment', title: 'Same file, different result', tag: 'Failure mode',
        paragraphs: ['Run the same artifact with and without WEATHER_API_URL. In this example the process validates that setting before making a request. Missing configuration makes startup fail even though the file still loads.', 'Use these outputs to locate the failure: a configuration error appears before a network request; a connection timeout appears after one.'],
        takeaway: 'Check the running environment before blaming the build.',
        states: { shell: 'stdout: forecast', file: 'Same artifact', process: 'Config accepted', service: 'Reachable' },
        flows: [flow('process', 'service', 'GET Oslo'), flow('service', 'process', 'forecast', 'ok')],
        metrics: [['Artifact', 'Unchanged'], ['API URL', 'Set'], ['Exit code', '0']],
        alternate: {
          baseline: 'Configured', option: 'Missing API URL', takeaway: 'The process exits with an error before a packet reaches the API.',
          states: { shell: 'stderr: missing API URL', file: 'Same artifact', process: 'Startup rejected' },
          flows: [flow('process', 'shell', 'configuration error', 'warn')],
          metrics: [['Artifact', 'Unchanged'], ['API URL', 'Missing'], ['Exit code', '1']],
        },
      },
      {
        chapterId: 'check', label: 'Exit and recap', title: 'The process ends; the file remains', tag: 'Knowledge check',
        paragraphs: ['When the command exits, the OS reclaims its memory and closes its handles. The script remains on disk; a new launch gets a new process and new in-memory state. Durable output only survives if the program wrote it somewhere durable.'],
        takeaway: 'Trace file → runtime → process → input/output → exit when debugging a program.',
        states: { shell: 'Exit status received', file: 'Still on disk', process: 'Exited' },
        flows: [flow('process', 'shell', 'exit status', 'ok')],
        metrics: [['Processes', '0'], ['Memory', 'Reclaimed'], ['Artifact', 'Still present']],
      },
    ],
  },
  'sw-api-contracts': {
    summary: 'Put an old mobile client and a new one against the same orders API. Break the contract, then roll out a compatible change.',
    nodes: [
      { id: 'old', label: 'Mobile v1', kind: 'client', x: 120, y: 145 },
      { id: 'new', label: 'Mobile v2', kind: 'client', x: 120, y: 320 },
      { id: 'api', label: 'Orders API', kind: 'service', x: 350, y: 230 },
      { id: 'contract', label: 'Response contract', kind: 'file', x: 590, y: 145 },
      { id: 'tests', label: 'Contract checks', kind: 'process', x: 590, y: 320 },
    ],
    steps: [
      {
        chapterId: 'understand', label: 'Make a promise', title: 'A client depends on more than a URL', tag: 'Mental model',
        paragraphs: ['Mobile v1 calls GET /orders/42 and expects a 200 response with totalCents as an integer. It also depends on what that number means, which errors are returned, and whether a request changes state.', 'The app and server are deployed independently. The server might ship today while the client stays installed for months.'],
        takeaway: 'An API contract covers shape and behavior, including the meaning of fields and errors.',
        states: { old: 'Expects totalCents', api: 'GET /orders/42', contract: 'totalCents: 2599' },
        flows: [flow('old', 'api', 'GET /orders/42')],
        metrics: [['Response', '200 OK'], ['Amount', '2,599 cents'], ['v1 client', 'Supported']],
      },
      {
        chapterId: 'mechanism', label: 'Break the client', title: 'A 200 response can still be a failure', tag: 'Failure mode',
        paragraphs: ['The server renames totalCents to total and starts returning dollars as a decimal. HTTP still says 200, but the old app cannot find the required field and its checkout screen fails.', 'Changing units without renaming the field is just as risky: the app might quietly display the wrong amount instead of raising an error.'],
        takeaway: 'Validate behavior at the consumer, not just status codes at the server.',
        states: { old: 'Missing totalCents', api: 'Renamed field', contract: 'total: 25.99' },
        flows: [flow('old', 'api', 'GET /orders/42'), flow('api', 'old', '200 · cannot decode', 'warn')],
        metrics: [['HTTP', '200 OK'], ['v1 parser', 'Failed'], ['Change', 'Breaking']],
      },
      {
        chapterId: 'apply', label: 'Add, then migrate', title: 'Ship the new value beside the old one', tag: 'Technique',
        paragraphs: ['Keep totalCents: 2599 with its exact meaning. Add an optional total field for new clients and roll out readers that use it when present. Run the existing client against the new response before rollout.', 'An additive field works only if older clients tolerate unknown fields. If they use strict decoders, use a negotiated or separate version instead.'],
        takeaway: 'Compatibility is a behavior to test with real consumers, not a property of the JSON diff.',
        states: { old: 'Reads totalCents', new: 'Reads total', api: 'Serves both fields', contract: 'totalCents + total', tests: 'v1 fixture passes' },
        flows: [flow('api', 'old', 'totalCents: 2599', 'ok'), flow('api', 'new', 'total: 25.99', 'ok'), flow('tests', 'api', 'verify old client')],
        metrics: [['v1 client', 'Pass'], ['v2 client', 'Pass'], ['Rollout', 'Both readers']],
        alternate: {
          baseline: 'Add both fields', option: 'Replace the old field', takeaway: 'The new client still works, but the old checkout breaks. The contract test catches that before rollout.',
          states: { old: 'Cannot decode', new: 'Reads total', api: 'Only total', contract: 'total: 25.99', tests: 'v1 fixture fails' },
          flows: [flow('api', 'old', 'missing required field', 'warn'), flow('api', 'new', 'total: 25.99', 'ok')],
          metrics: [['v1 client', 'Fail'], ['v2 client', 'Pass'], ['Rollout', 'Blocked']],
        },
      },
      {
        chapterId: 'analysis', label: 'Retire safely', title: 'Measure who still uses the old contract', tag: 'Trade-off',
        paragraphs: ['Track requests by client capability or version, and tell consumers when support will end. Roll forward new readers first and keep a rollback path while both shapes are served.', 'If the change cannot be compatible, maintain a separate version during migration. Removing the old one is an explicit decision after the supported clients have moved.'],
        takeaway: 'Versioning buys migration time and costs ongoing support. Use it when you cannot preserve the old promise.',
        states: { old: 'Still in use', new: 'Adoption growing', api: 'Old + new served', tests: 'Run both contracts' },
        flows: [flow('old', 'api', 'v1 traffic'), flow('new', 'api', 'v2 traffic', 'ok'), flow('api', 'tests', 'observe + verify')],
        metrics: [['v1 traffic', 'Still present'], ['Remove v1?', 'Not yet'], ['Rollback', 'Available']],
      },
      {
        chapterId: 'check', label: 'Review the contract', title: 'Ask what a deployed client will observe', tag: 'Knowledge check',
        paragraphs: ['Before releasing, inspect one old request with the new server and one new request with the old server if rollback must work. Include failure responses and the semantic meaning of returned data, not only required fields.'],
        takeaway: 'Ship readers and writers in an order that preserves the promises deployed clients need.',
        states: { old: 'v1 check passes', new: 'v2 check passes', api: 'Compatible rollout', tests: 'Release gate open' },
        flows: [flow('tests', 'api', 'compatible', 'ok')],
        metrics: [['Shape', 'Verified'], ['Semantics', 'Verified'], ['Migration', 'Tracked']],
      },
    ],
  },
  'sw-distributed': {
    summary: 'Follow a write through replicas, observe a stale read, and choose what happens when a network partition cuts the cluster in two.',
    nodes: [
      { id: 'client', label: 'Client', kind: 'client', x: 120, y: 225 },
      { id: 'leader', label: 'Leader A', kind: 'store', x: 350, y: 145 },
      { id: 'near', label: 'Replica B', kind: 'store', x: 590, y: 145 },
      { id: 'far', label: 'Replica C', kind: 'store', x: 590, y: 325 },
    ],
    steps: [
      {
        chapterId: 'understand', label: 'Make copies', title: 'One logical record, three physical copies', tag: 'Mental model',
        paragraphs: ['A, B and C all hold version 7 of the same record. Replication keeps copies on different machines, so reads can be spread across them and a failed machine need not mean lost data.', 'Copying is work over a network. When a write arrives, the copies will not all change at the same instant.'],
        takeaway: 'Replication tells you where the copies are. A consistency guarantee tells you what a client can observe.',
        states: { client: 'Reads a record', leader: 'v7', near: 'v7', far: 'v7' },
        flows: [flow('client', 'leader', 'read'), flow('leader', 'client', 'v7', 'ok')],
        metrics: [['Copies', '3'], ['Latest version', 'v7'], ['Replica lag', 'None']],
      },
      {
        chapterId: 'mechanism', label: 'Watch a write', title: 'Acknowledged does not mean every replica has it', tag: 'Trace',
        paragraphs: ['The client writes version 8. In this asynchronous example, the leader acknowledges after committing locally; it ships the change to replicas separately.', 'B has already applied version 8, but C still has version 7. If the leader fails before another replica receives an acknowledged write, a failover can lose it.'],
        takeaway: 'State exactly what an acknowledgement promises: local commit, a replica, or a majority.',
        states: { client: 'Write acknowledged', leader: 'v8 · committed', near: 'v8 · applied', far: 'v7 · behind' },
        flows: [flow('client', 'leader', 'write v8'), flow('leader', 'near', 'replicate v8', 'ok'), flow('leader', 'far', 'delayed v8', 'warn')],
        metrics: [['Leader', 'v8'], ['Replica C', 'v7'], ['Write ack', 'Leader only']],
      },
      {
        chapterId: 'apply', label: 'Read after writing', title: 'The same client can read an older value', tag: 'Technique',
        paragraphs: ['The client reads from C immediately after its successful write. C returns version 7. Nothing is wrong with the request; C just has not applied version 8 yet.', 'Route a client’s read to the leader after a write, or require the replica to catch up to the committed version the client saw. That can give read-your-writes for the session, without making all reads globally linearizable.'],
        takeaway: 'A fast replica read can be stale. Choose the routing policy for the guarantee this operation needs.',
        states: { client: 'Sees v7 after writing v8', leader: 'v8', near: 'v8', far: 'v7 · behind' },
        flows: [flow('client', 'far', 'read replica'), flow('far', 'client', 'stale v7', 'warn')],
        metrics: [['Read target', 'Replica C'], ['Observed', 'v7 · stale'], ['Latest', 'v8']],
        alternate: {
          baseline: 'Read replica C', option: 'Read from leader', takeaway: 'The leader serves version 8; this client sees its own write.',
          states: { client: 'Sees its own v8', leader: 'v8', near: 'v8', far: 'v7 · behind' },
          flows: [flow('client', 'leader', 'read leader'), flow('leader', 'client', 'current v8', 'ok')],
          metrics: [['Read target', 'Leader A'], ['Observed', 'v8'], ['Latest', 'v8']],
        },
      },
      {
        chapterId: 'analysis', label: 'Split the network', title: 'A partition forces a choice', tag: 'Trade-off',
        paragraphs: ['A and B can talk; C is isolated. In a majority-based design, C cannot confirm a write alone. Refusing it protects a single committed history, but the isolated client cannot complete that write.', 'A different design can accept local writes on both sides and reconcile later. That can work for mergeable operations, but is unsafe for a last-seat reservation unless the system enforces the invariant another way.'],
        takeaway: 'During a partition, decide whether this operation can tolerate rejecting requests or reconciling divergent writes.',
        states: { client: 'Write routed to C', leader: 'v8 · majority side', near: 'v8 · majority side', far: 'Minority · rejects write' },
        flows: [flow('leader', 'far', 'link down', 'warn', true), flow('far', 'client', 'write unavailable', 'warn')],
        metrics: [['Partition', 'A + B | C'], ['C has quorum?', 'No'], ['Write at C', 'Rejected']],
        alternate: {
          baseline: 'Require a majority', option: 'Accept locally', takeaway: 'C responds, but the copies can diverge. The app must define how to reconcile and what conflicts it can tolerate.',
          states: { client: 'Write accepted by C', leader: 'v8 · other side', near: 'v8 · other side', far: 'Local update · divergent' },
          flows: [flow('leader', 'far', 'link down', 'warn', true), flow('client', 'far', 'local write'), flow('far', 'client', 'accepted locally', 'ok')],
          metrics: [['Partition', 'A + B | C'], ['Write at C', 'Accepted'], ['Reconcile', 'Required']],
        },
      },
      {
        chapterId: 'check', label: 'Choose a guarantee', title: 'Design for the cost of a wrong answer', tag: 'Knowledge check',
        paragraphs: ['A stale page-view count and a double-sold ticket do not cost the same. Specify which replica may answer, when writes are acknowledged, and what the client sees during lag, timeout or failover.', 'A majority is a building block. The protocol still needs leader and commit rules that enforce the guarantee you advertise.'],
        takeaway: 'Choose consistency and availability per operation, and verify the behavior under failure.',
        states: { client: 'Requests a guarantee', leader: 'v8', near: 'v8', far: 'v8 · caught up' },
        flows: [flow('leader', 'far', 'catch up', 'ok'), flow('leader', 'client', 'committed v8', 'ok')],
        metrics: [['Copies', '3'], ['Version', 'v8'], ['Partition', 'Healed']],
      },
    ],
  },
}
