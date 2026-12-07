// Long-form isometric walkthroughs. Scenes use the same engine as Opsyard:
// one grid cell per node, declarative add/flow/status steps, and stateAt() so
// Back and Replay always rebuild the same picture.

export type IsoSignal = 'ok' | 'err' | 'warn' | 'info' | 'off'

export interface IsoFlow {
  a: string
  b: string
  t?: string
  err?: boolean
  walk?: boolean
}

export interface IsoStatus {
  id: string
  s: IsoSignal
  t: string
}

export type IsoAct = ({ k: 'flow' } & IsoFlow) | { k: 'say'; id: string; t: string }

export interface IsoNode {
  id: string
  label: string
  shape: string
  x: number
  y: number
  icon?: string
  sub?: string
}

export interface IsoZone {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
}

export interface IsoStep {
  id: string
  label: string
  t: string
  tag: string
  paragraphs: string[]
  keyIdea: string
  practice?: string
  add?: string[]
  del?: string[]
  hot?: string[]
  flow?: IsoFlow[]
  st?: IsoStatus[]
  acts?: IsoAct[]
}

export interface IsoLesson {
  summary: string
  goals: string[]
  nodes: IsoNode[]
  zones: IsoZone[]
  steps: IsoStep[]
}

const f = (a: string, b: string, t?: string, err = false): IsoFlow => ({ a, b, t, err })
const s = (id: string, state: IsoSignal, t: string): IsoStatus => ({ id, s: state, t })

export const ISO_LESSONS: Record<string, IsoLesson> = {
  'sw-values-functions': {
    summary: 'Follow one sign-up from raw values to saved state, and see where functions, errors and side effects fit.',
    goals: [
      'Tell a value, a variable and a piece of state apart.',
      'Explain what a function receives and returns.',
      'See why an error is a normal result the caller must handle.',
      'Spot shared state and half-finished work before they cause trouble.',
    ],
    nodes: [
      { id: 'form', label: 'Sign-up form', shape: 'card', x: 0, y: 0, sub: 'email + age' },
      { id: 'memory', label: 'Working state', shape: 'folder', x: 0, y: 2, sub: 'email, age' },
      { id: 'check', label: 'validate()', shape: 'shield', x: 2, y: -2, sub: 'pure function' },
      { id: 'clean', label: 'Clean values', shape: 'doc', x: 3, y: 0, sub: 'new copy' },
      { id: 'db', label: 'Accounts', shape: 'db', x: 5, y: 0, sub: 'saved state' },
      { id: 'mail', label: 'Email service', shape: 'cloud', x: 4, y: 2, sub: 'side effect' },
      { id: 'error', label: 'Error result', shape: 'flag', x: 0, y: -2, sub: 'duplicate email' },
      { id: 'second', label: 'Second request', shape: 'laptop', x: 4, y: 4, sub: 'same account' },
    ],
    zones: [],
    steps: [
      {
        id: 'understand',
        label: 'A value',
        t: 'A value is one piece of information',
        tag: 'Start here',
        paragraphs: [
          'A value is a single fact a program can hold: the text “ana@example.com”, the number 34, or the answer true.',
          'Every value has a type. The number 34 can be added to another number. The text “34” only looks like a number; it is a different kind of value.',
          'Think of values as ingredients on a kitchen counter. They are simply there. Nothing has been cooked yet.',
        ],
        keyIdea: 'Values are the facts a program works with, and every value has a type.',
        st: [s('form', 'info', 'email = ana@…')],
      },
      {
        id: 'names',
        label: 'Names',
        t: 'A variable is a name for a value',
        tag: 'Variables',
        paragraphs: [
          'Instead of repeating the email address everywhere, the program stores it under a name: email = “ana@example.com”.',
          'The name is not the value. It is a label that points to a place in working memory. Changing the value behind the label changes the program’s state.',
          'Choose names that say what the value means: email, age, totalCents. A name such as x saves typing but costs understanding.',
        ],
        keyIdea: 'A variable names a value so the program can find it again.',
        add: ['memory'],
        flow: [f('form', 'memory', 'email')],
        st: [s('memory', 'info', 'email = ana@…')],
      },
      {
        id: 'state',
        label: 'State',
        t: 'State is information that can change',
        tag: 'What changes',
        paragraphs: [
          'State is any value the program remembers between steps. The form starts with age = 34. Later the person edits it to 35.',
          'State lets a program continue a job. It also makes the result depend on what happened earlier, so the same function can behave differently on a second call.',
          'Write down who owns each piece of state, what may change it, and which changes are allowed.',
        ],
        keyIdea: 'State is remembered information; its history matters.',
        flow: [f('form', 'memory', 'update age')],
        st: [s('memory', 'warn', 'age 34 → 35')],
      },
      {
        id: 'functions',
        label: 'Functions',
        t: 'A function is a named job with inputs',
        tag: 'A named job',
        paragraphs: [
          'A function packages a small job. It receives inputs, does one thing, and returns an output. Here validate(form) receives the form values.',
          'Calling a function is like handing ingredients to a cook: the inputs go in, and a result comes back. The caller does not need to know every step inside.',
          'Keep each function focused. A function that validates, saves and sends email is hard to test and hard to reuse.',
        ],
        keyIdea: 'A function turns inputs into an output under a name.',
        add: ['check'],
        flow: [f('form', 'check', 'email, age')],
        st: [s('check', 'info', 'running')],
      },
      {
        id: 'pure',
        label: 'Pure result',
        t: 'A pure function returns a new value',
        tag: 'No surprises',
        paragraphs: [
          'validate reads the inputs and builds a new object with clean values. It does not edit the form and does not contact another service.',
          'A function like this is pure: the same inputs always produce the same output, and nothing outside the function changes.',
          'Pure functions are easy to test. You can check the output without setting up a database, a network or a clock.',
        ],
        keyIdea: 'Pure functions only compute; they do not change the world.',
        add: ['clean'],
        flow: [f('check', 'clean', 'clean values')],
        st: [s('clean', 'ok', 'valid')],
      },
      {
        id: 'effects',
        label: 'Side effects',
        t: 'Side effects change something outside the function',
        tag: 'Changing the world',
        paragraphs: [
          'Saving the account and sending a welcome email are side effects. They leave a mark that still exists after the function returns.',
          'Side effects are necessary, but they should be visible. A caller must know that a retry might save twice or send two emails.',
          'Notice the split: validate is pure, while saveAccount and sendEmail talk to the outside world.',
        ],
        keyIdea: 'Side effects are real-world changes; name them and plan for failure.',
        add: ['db', 'mail'],
        flow: [f('clean', 'db', 'save'), f('clean', 'mail', 'send welcome')],
        st: [s('db', 'info', 'saving'), s('mail', 'info', 'sending')],
      },
      {
        id: 'errors',
        label: 'Errors',
        t: 'An error is a result the caller must handle',
        tag: 'A possible result',
        paragraphs: [
          'If the email already exists, validate cannot return clean values. It returns an error result instead: DUPLICATE_EMAIL.',
          'An error is not a crash. It is a normal outcome that the next piece of code must inspect. Ignoring it is like ignoring a red traffic light.',
          'The caller can then show a message, ask for another email, or stop the sign-up. Each choice is a real product decision.',
        ],
        keyIdea: 'Errors are part of the function’s contract, not an accident.',
        add: ['error'],
        flow: [f('check', 'error', 'duplicate', true)],
        st: [s('error', 'err', 'DUPLICATE_EMAIL'), s('check', 'warn', 'rejected')],
      },
      {
        id: 'boundary',
        label: 'Validate early',
        t: 'Check input at the boundary',
        tag: 'At the edge',
        paragraphs: [
          'Bad values should be stopped as early as possible. In this run age is -2 and the email has no @ sign.',
          'Validation at the boundary keeps bad data out of the database and gives the person a clear message while they can still fix it.',
          'The boundary is the edge of your system: a form, an API request, or a message from another service.',
        ],
        keyIdea: 'Validate at the edge so bad data cannot travel deeper.',
        hot: ['form', 'check'],
        flow: [f('form', 'check', 'age = -2', true)],
        st: [s('form', 'err', 'age must be ≥ 0'), s('check', 'warn', '2 problems')],
      },
      {
        id: 'owner',
        label: 'Ownership',
        t: 'Every piece of state needs an owner',
        tag: 'Who owns state',
        paragraphs: [
          'The form owns what the person typed. The database owns the saved account. The email service owns delivery status.',
          'When ownership is unclear, two parts of the program may update the same value and quietly overwrite each other.',
          'Name the owner and the allowed transitions: new → saved → email pending → complete.',
        ],
        keyIdea: 'One owner per piece of state prevents silent conflicts.',
        add: ['second'],
        flow: [f('second', 'db', 'change plan')],
        st: [s('db', 'ok', 'account 42'), s('second', 'info', 'same account')],
      },
      {
        id: 'sharing',
        label: 'Shared state',
        t: 'Shared state depends on order',
        tag: 'Two writers',
        paragraphs: [
          'The account page and a support tool both change the same account at nearly the same time.',
          'If both read plan = basic and then both write, the last write wins and the other change disappears. This is called a lost update.',
          'Fixes include a version check, a transaction, or a single owner that serializes changes. Pick one and make it explicit.',
        ],
        keyIdea: 'When two writers share state, define how conflicts are detected.',
        hot: ['db'],
        flow: [f('second', 'db', 'write plan', true)],
        st: [s('db', 'warn', 'version 7'), s('second', 'warn', 'read version 7')],
      },
      {
        id: 'partial',
        label: 'Partial work',
        t: 'A failure can leave half-finished work',
        tag: 'Failure',
        paragraphs: [
          'The account is saved, but the email service is down. The sign-up is partly complete.',
          'The program should record a pending email and retry later, rather than telling the person the whole sign-up failed.',
          'Ask two questions for every side effect: can it be retried safely, and how will we know it finished?',
        ],
        keyIdea: 'Plan for partial success, not only total success or total failure.',
        flow: [f('clean', 'mail', 'retry later', true)],
        st: [s('db', 'ok', 'saved'), s('mail', 'err', 'email failed'), s('error', 'info', 'email pending')],
      },
      {
        id: 'check',
        label: 'Check',
        t: 'Put the pieces together',
        tag: 'Quick check',
        paragraphs: [
          'Values hold facts. Variables name them. State remembers them across steps. Functions transform them. Errors describe outcomes the caller must handle. Side effects change the world.',
          'A safe design keeps pure calculations separate, validates at the boundary, gives each piece of state one owner, and makes failures visible.',
          'Use the quiz below to check that you can tell these pieces apart.',
        ],
        keyIdea: 'Small pure functions + explicit state + handled errors = behaviour you can reason about.',
        st: [s('db', 'ok', 'saved'), s('mail', 'ok', 'email sent'), s('second', 'info', 'plan updated')],
      },
    ],
  },

  'sw-concurrency': {
    summary: 'Watch a photo upload service move from one worker to a queue, then hit real overload and push back safely.',
    goals: [
      'Tell concurrency apart from parallelism.',
      'Explain what a queue absorbs and what it cannot fix.',
      'Read a growing backlog from arrival and service rates.',
      'Choose a safe response when the queue is full or a job is late.',
    ],
    nodes: [
      { id: 'users', label: 'Users', shape: 'team', x: 0, y: 0, sub: 'uploads per second' },
      { id: 'api', label: 'Upload API', shape: 'server', x: 2, y: 0 },
      { id: 'queue', label: 'Job queue', shape: 'queue', x: 4, y: 0, sub: 'bounded later' },
      { id: 'w1', label: 'Worker 1', shape: 'server', x: 6, y: 0, sub: 'image resize' },
      { id: 'w2', label: 'Worker 2', shape: 'server', x: 6, y: 2, sub: 'image resize' },
      { id: 'store', label: 'Image store', shape: 'db', x: 8, y: 1 },
      { id: 'monitor', label: 'Queue monitor', shape: 'gauge', x: 1, y: 2, sub: 'age + length' },
      { id: 'reject', label: 'Reject / 429', shape: 'flag', x: 3, y: 2, sub: 'shed load' },
      { id: 'clock', label: 'Deadline', shape: 'gauge', x: 7, y: 4, sub: '30 seconds' },
    ],
    zones: [
      { id: 'zone-producer', label: 'Producer side', x: 1, y: -0.6, w: 2.4, h: 1.4 },
      { id: 'zone-consumer', label: 'Consumer side', x: 5, y: 0, w: 3.4, h: 3 },
    ],
    steps: [
      {
        id: 'understand',
        label: 'One at a time',
        t: 'One request, one job, one worker',
        tag: 'Start here',
        paragraphs: [
          'A user uploads a photo. The API receives it and hands the resize work to a single worker. The worker saves the result, then the API replies.',
          'While the worker is busy, the next user has to wait. Nothing is broken, but the service can only finish one job at a time.',
          'This is a sequential flow: each step starts after the previous one ends.',
        ],
        keyIdea: 'Sequential work is simple because only one thing happens at a time.',
        flow: [f('users', 'api', 'upload'), f('api', 'store', 'save image')],
        st: [s('api', 'info', 'busy · 1 job'), s('store', 'ok', '1 image')],
      },
      {
        id: 'overlap',
        label: 'Overlap',
        t: 'Concurrency overlaps waiting',
        tag: 'Two jobs',
        paragraphs: [
          'Most of the job is waiting: reading the file, resizing, writing to storage. Waiting does not need the CPU.',
          'The API can accept a second upload and start it before the first one finishes. The two jobs make progress during overlapping time.',
          'Concurrency is about overlap. Parallelism is about doing two things at the exact same instant on two cores. They are related, not identical.',
        ],
        keyIdea: 'Concurrency lets work overlap, especially while one job waits.',
        add: ['w1'],
        flow: [f('api', 'w1', 'job 1'), f('w1', 'store', 'save')],
        st: [s('api', 'warn', '2 waiting'), s('w1', 'info', 'busy')],
      },
      {
        id: 'race',
        label: 'Shared counter',
        t: 'Two workers can corrupt shared state',
        tag: 'A race',
        paragraphs: [
          'Both workers update the same counter: “images processed”. Each reads 41, then each writes 42.',
          'One update is lost because read and write are separate operations. The final count should be 43 but shows 42.',
          'Protect shared state with an atomic operation, a lock, or a single owner. Better still, avoid sharing the value at all.',
        ],
        keyIdea: 'When two tasks share mutable state, define how the update stays correct.',
        add: ['w2'],
        flow: [f('api', 'w2', 'job 2'), f('w1', 'store', 'write 42', true), f('w2', 'store', 'write 42', true)],
        st: [s('store', 'warn', 'read 41'), s('w1', 'err', 'wrote 42'), s('w2', 'err', 'wrote 42')],
      },
      {
        id: 'queue',
        label: 'Add a queue',
        t: 'A queue separates who produces from who works',
        tag: 'Decoupling',
        paragraphs: [
          'Instead of calling a worker directly, the API places a job in a queue. A worker takes the next job when it is free.',
          'The producer and the consumer no longer need to be ready at the same moment. A short burst can wait in the queue instead of failing.',
          'This is the main benefit of a queue: it absorbs a temporary difference in speed.',
        ],
        keyIdea: 'A queue decouples arrival from processing.',
        add: ['queue'],
        flow: [f('api', 'queue', 'enqueue'), f('queue', 'w1', 'next job'), f('queue', 'w2', 'next job')],
        st: [s('queue', 'ok', '3 waiting'), s('w1', 'info', 'busy'), s('w2', 'info', 'busy')],
      },
      {
        id: 'pull',
        label: 'Pull work',
        t: 'Workers pull at their own speed',
        tag: 'Workers',
        paragraphs: [
          'Each worker asks for the next job when it is ready. A fast worker takes more jobs; a slow worker takes fewer.',
          'No one has to guess which worker is free. The queue hands work to whoever asks next.',
          'The API now replies as soon as the job is safely queued. The actual resize happens later.',
        ],
        keyIdea: 'Pull-based workers match their own capacity instead of being pushed work.',
        hot: ['w1', 'w2'],
        flow: [f('queue', 'w1', 'job'), f('queue', 'w2', 'job')],
        st: [s('queue', 'ok', 'empty'), s('w1', 'info', 'busy'), s('w2', 'info', 'busy')],
      },
      {
        id: 'rates',
        label: 'Rates',
        t: 'Compare arrival rate with service rate',
        tag: 'The math',
        paragraphs: [
          'Suppose 1,000 jobs arrive each second, but the workers can finish only 700 each second.',
          'The queue grows by 300 jobs every second: 1,000 in, 700 out. A queue is a buffer, not extra capacity.',
          'Always compare the two rates. If arrivals stay higher, no amount of waiting will empty the queue.',
        ],
        keyIdea: 'Backlog grows whenever arrival is faster than service.',
        add: ['monitor'],
        flow: [f('users', 'api', '1,000/s'), f('monitor', 'queue', 'watching')],
        st: [s('queue', 'warn', '1,000 in · 700 out'), s('monitor', 'warn', 'growing +300/s')],
      },
      {
        id: 'backlog',
        label: 'Backlog',
        t: 'An unbounded queue hides the overload',
        tag: 'Hidden trouble',
        paragraphs: [
          'After a few minutes the queue holds 12,400 jobs. The oldest job is 8 minutes old.',
          'Nothing looks down: the API still accepts uploads and the workers are busy. But every user waits longer, and the queue uses more memory.',
          'A queue without a limit turns an overload problem into a latency and memory problem. It also makes recovery slower.',
        ],
        keyIdea: 'An unbounded queue stores trouble instead of reporting it.',
        st: [s('queue', 'err', '12,400 waiting'), s('monitor', 'err', 'age 8 min')],
      },
      {
        id: 'bound',
        label: 'Bound it',
        t: 'A limit forces a visible decision',
        tag: 'Admission control',
        paragraphs: [
          'Set a maximum queue length, such as 500 jobs. When the queue is full, the API must choose what to do next.',
          'It can reject new work, defer it, drop low-priority work, or add capacity. Each choice has a different user impact.',
          'A clear limit is kinder than silent growth because the system tells the truth while it still can.',
        ],
        keyIdea: 'A bounded queue makes overload visible and actionable.',
        add: ['reject'],
        flow: [f('api', 'reject', '429 when full')],
        st: [s('queue', 'info', 'max 500'), s('reject', 'warn', 'shed load')],
      },
      {
        id: 'pressure',
        label: 'Push back',
        t: 'Backpressure tells the producer to slow down',
        tag: 'Backpressure',
        paragraphs: [
          'Backpressure is a signal back to the producer: “I cannot safely accept more work at this rate.”',
          'The API can return HTTP 429 with a Retry-After time, slow its own intake, or ask the client to batch requests.',
          'The important part is that the signal travels upstream. Without it, the overload simply moves to the next component.',
        ],
        keyIdea: 'Backpressure moves the decision upstream instead of hiding it downstream.',
        hot: ['api', 'queue'],
        flow: [f('api', 'users', 'slow down', true)],
        st: [s('api', 'warn', 'queue full'), s('users', 'warn', 'retry after 2s'), s('queue', 'err', '500 / 500')],
      },
      {
        id: 'deadline',
        label: 'Deadlines',
        t: 'Work that is too late should stop',
        tag: 'Cancellation',
        paragraphs: [
          'Every job gets a deadline, such as 30 seconds. If the result cannot be ready in time, finishing it may be useless.',
          'A worker should check the deadline and cancel expired work. That frees capacity for jobs users still care about.',
          'Cancellation must reach the whole job, including any downstream call. Otherwise the worker stops but the work continues elsewhere.',
        ],
        keyIdea: 'A deadline is a promise about time; cancel work that can no longer keep it.',
        add: ['clock'],
        flow: [f('clock', 'w2', '30s'), f('queue', 'w2', 'expired job', true)],
        st: [s('w2', 'err', 'expired'), s('clock', 'warn', 'deadline passed')],
      },
      {
        id: 'retry',
        label: 'Retry safely',
        t: 'A retry must not repeat a side effect',
        tag: 'Idempotency',
        paragraphs: [
          'The worker timed out, but the image may already be saved. Retrying blindly could store a duplicate or charge twice.',
          'Use an idempotency key: the same job ID produces the same result, even if the request arrives again.',
          'Retry only work that is safe to repeat. For unsafe work, check the result first or ask a human to decide.',
        ],
        keyIdea: 'Retry is safe only when repeating the side effect is safe.',
        flow: [f('w2', 'store', 'save twice', true)],
        st: [s('store', 'warn', 'duplicate check'), s('w2', 'info', 'retry id 7')],
      },
      {
        id: 'check',
        label: 'Check',
        t: 'Put the overload plan together',
        tag: 'Quick check',
        paragraphs: [
          'Workers overlap waiting. A queue absorbs short bursts. A limit, a deadline and backpressure keep a long burst from becoming a silent outage.',
          'Watch queue age, not just queue length. Age tells you what users actually feel.',
          'Use the quiz below to check the difference between buffering, scaling and shedding load.',
        ],
        keyIdea: 'Bound the queue, watch the age, and tell producers when to slow down.',
        hot: ['queue', 'monitor', 'reject'],
        flow: [f('users', 'api', 'steady'), f('api', 'queue', '≤ 500'), f('queue', 'w1', 'job'), f('queue', 'w2', 'job')],
        st: [s('queue', 'ok', 'age 1s'), s('monitor', 'ok', 'healthy'), s('reject', 'off', '0 rejected')],
      },
    ],
  },

  'sw-consensus-failure-detection': {
    summary: 'Follow a leader, a partition, an old lease and a fencing token to see why timeouts cannot prove a machine is dead.',
    goals: [
      'Explain why a majority is safer than one machine’s opinion.',
      'Separate safety from liveness during a partition.',
      'See how a lease and a fencing token stop an old leader.',
      'Treat a timeout as suspicion, not proof of failure.',
    ],
    nodes: [
      { id: 'writer', label: 'Writer', shape: 'laptop', x: 0, y: 0 },
      { id: 'a', label: 'Node A', shape: 'server', x: 2, y: -1, sub: 'leader · term 7' },
      { id: 'b', label: 'Node B', shape: 'server', x: 2, y: 1, sub: 'follower' },
      { id: 'c', label: 'Node C', shape: 'server', x: 4, y: 0, sub: 'follower' },
      { id: 'storage', label: 'Shared storage', shape: 'db', x: 6, y: 0 },
      { id: 'clock', label: 'Lease clock', shape: 'gauge', x: 0, y: 2, sub: '10 seconds' },
      { id: 'token', label: 'Fencing token', shape: 'key', x: 6, y: 2, sub: '7, 8, 9…' },
      { id: 'observer', label: 'Failure detector', shape: 'gauge', x: 4, y: 3, sub: 'heartbeat 3s' },
    ],
    zones: [],
    steps: [
      {
        id: 'understand',
        label: 'One leader',
        t: 'One node accepts the write',
        tag: 'Start here',
        paragraphs: [
          'Three servers keep the same small piece of state: the current value is 41. Node A is the leader for term 7.',
          'The writer sends its change to the leader. A single front door avoids two writers changing the value in different orders.',
          'The leader is not special hardware. It is a role the other nodes agree to for a period called a term.',
        ],
        keyIdea: 'A leader gives writes one order, but only while the group agrees.',
        add: ['b', 'c'],
        flow: [f('writer', 'a', 'write 42')],
        st: [s('a', 'info', 'leader · term 7'), s('b', 'off', 'follower'), s('c', 'off', 'follower')],
      },
      {
        id: 'replicate',
        label: 'Copies',
        t: 'The leader sends a copy to the followers',
        tag: 'Replication',
        paragraphs: [
          'Before the write counts as committed, the leader sends it to the followers. Node B and Node C store their own copy.',
          'If the leader disappears, another node can continue because it already has the value.',
          'A copy is useful only when the group knows how many copies are enough. That is the next question.',
        ],
        keyIdea: 'Replication keeps the value alive when one machine fails.',
        add: ['storage'],
        flow: [f('a', 'b', 'copy 42'), f('a', 'c', 'copy 42'), f('c', 'storage', 'commit')],
        st: [s('b', 'ok', 'copy 42'), s('c', 'ok', 'copy 42'), s('storage', 'ok', 'value 42')],
      },
      {
        id: 'quorum',
        label: 'Quorum',
        t: 'A majority is two out of three',
        tag: 'The rule',
        paragraphs: [
          'With three nodes, two form a majority. Any two groups of two must share at least one node, so they cannot both claim a fresh majority without meeting.',
          'This overlap is why a majority can make a safe decision while a lone node cannot.',
          'The rule is about membership: know which nodes count, and require more than half of them.',
        ],
        keyIdea: 'A quorum is more than half of a known group.',
        hot: ['a', 'b', 'c'],
        st: [s('a', 'info', '2 of 3'), s('b', 'info', '2 of 3'), s('c', 'info', '2 of 3')],
      },
      {
        id: 'partition',
        label: 'Partition',
        t: 'The network can split the group',
        tag: 'Network split',
        paragraphs: [
          'Now the link between A and the others fails. B and C can still talk to each other, but neither can reach A.',
          'This is a partition: the machines are alive, but their messages are not arriving. A timeout cannot tell “dead” from “slow” or “cut off”.',
          'The system must keep working under a stated assumption about how many failures it can survive.',
        ],
        keyIdea: 'A partition is a communication failure, not necessarily a crash.',
        flow: [f('a', 'b', 'no route', true), f('a', 'c', 'no route', true)],
        st: [s('a', 'err', 'alone'), s('b', 'warn', 'cannot reach A'), s('c', 'warn', 'cannot reach A')],
      },
      {
        id: 'minority',
        label: 'Minority stops',
        t: 'A minority must refuse to decide',
        tag: 'Safety first',
        paragraphs: [
          'A is alone, so it no longer has a majority. It must stop accepting writes instead of guessing.',
          'Refusing the write protects safety: no invalid value is committed. It costs liveness: that writer must wait or try another leader.',
          'Safety means nothing bad happens. Liveness means something good eventually happens. A partition forces a choice about which one waits.',
        ],
        keyIdea: 'A minority may be alive, but it must not act as a majority.',
        hot: ['a'],
        flow: [f('writer', 'a', 'write 43', true)],
        st: [s('a', 'err', 'no quorum'), s('writer', 'warn', 'write refused')],
      },
      {
        id: 'election',
        label: 'New leader',
        t: 'The majority elects a new leader',
        tag: 'Term 8',
        paragraphs: [
          'B and C still form a majority. They choose B as the leader for a new, higher term: term 8.',
          'The higher term is a fact everyone can compare. A message from term 7 is older than a message from term 8.',
          'The writer can now send its change to B. The group has not healed, but it can still make progress.',
        ],
        keyIdea: 'A higher term lets the group recognise newer decisions.',
        flow: [f('writer', 'b', 'write 43'), f('b', 'c', 'copy 43')],
        st: [s('b', 'info', 'leader · term 8'), s('c', 'ok', 'copy 43'), s('a', 'warn', 'old term 7')],
      },
      {
        id: 'wake',
        label: 'Old leader',
        t: 'The old leader wakes up and still feels in charge',
        tag: 'Split brain',
        paragraphs: [
          'A was only paused. It wakes up, remembers term 7, and still believes it is the leader.',
          'If A writes to shared storage, it could overwrite the newer value from B. Two leaders acting at once is called split brain.',
          'The system needs a check at the storage boundary, not just a promise inside A.',
        ],
        keyIdea: 'A paused process can resume with an old belief about the world.',
        hot: ['a'],
        flow: [f('a', 'storage', 'write v41', true)],
        st: [s('a', 'warn', 'thinks leader'), s('storage', 'err', 'newer value exists')],
      },
      {
        id: 'lease',
        label: 'Lease',
        t: 'A lease is permission for a limited time',
        tag: 'Time assumption',
        paragraphs: [
          'A lease says “you may act as leader until time T”. It is useful because the group does not need to ask for permission on every write.',
          'But a lease depends on clocks and on a maximum pause length. If a process pauses longer than the lease, it must not assume the lease is still valid.',
          'The safe move is to treat a lease as a hint that must be checked, not as proof that no one else has moved on.',
        ],
        keyIdea: 'A lease is bounded by time, and time assumptions can fail.',
        add: ['clock'],
        flow: [f('clock', 'a', 'lease 10s')],
        st: [s('a', 'info', 'lease until T'), s('clock', 'warn', 'clock can drift')],
      },
      {
        id: 'token',
        label: 'Fencing',
        t: 'A fencing token grows with every new leader',
        tag: 'The guard',
        paragraphs: [
          'Every new leader receives a token that is larger than every token before it: 7, then 8, then 9.',
          'The storage remembers the largest token it has accepted. A write carrying token 7 is rejected after token 8 has been seen.',
          'The token is checked at the resource itself. Even if the old leader is confused, the storage can still say no.',
        ],
        keyIdea: 'A monotonic token lets the resource reject a stale leader.',
        add: ['token'],
        flow: [f('token', 'storage', 'token 8'), f('b', 'storage', 'write 43')],
        st: [s('token', 'info', 'latest 8'), s('storage', 'ok', 'accept ≥ 8')],
      },
      {
        id: 'fenced',
        label: 'Rejected',
        t: 'The stale write is refused',
        tag: 'Fenced',
        paragraphs: [
          'A finally sends its old write with token 7. Storage compares 7 with the largest seen token, 8, and rejects it.',
          'A learns that it is stale. It can stop, refresh its view, or step down. The newer value stays safe.',
          'Fencing turns “please do not write” into an enforceable rule at the exact place where the write happens.',
        ],
        keyIdea: 'Fencing enforces order at the storage boundary.',
        hot: ['a', 'storage'],
        flow: [f('a', 'storage', 'token 7', true)],
        st: [s('storage', 'err', 'reject 7'), s('a', 'err', 'fenced'), s('b', 'ok', 'value 43'), s('token', 'info', 'latest 8')],
      },
      {
        id: 'detector',
        label: 'Detection',
        t: 'A timeout is a suspicion, not proof',
        tag: 'Failure detection',
        paragraphs: [
          'A failure detector sends heartbeats and waits for replies. If no reply arrives within the timeout, it marks the node as suspected.',
          'Suspected is not the same as dead. The node may be paused, slow, or cut off by the network. Acting on suspicion needs a safe rule, such as a quorum or a fence.',
          'Short timeouts detect trouble faster but create more false alarms. Long timeouts reduce false alarms but leave the system waiting.',
        ],
        keyIdea: 'Failure detection produces suspicion; quorums and fences make it safe to act.',
        add: ['observer'],
        flow: [f('observer', 'a', 'no heartbeat', true), f('observer', 'b', 'heartbeat ok')],
        st: [s('observer', 'warn', 'A suspected'), s('b', 'ok', 'alive'), s('a', 'off', 'unknown')],
      },
      {
        id: 'check',
        label: 'Check',
        t: 'Put the coordination rules together',
        tag: 'Quick check',
        paragraphs: [
          'A leader gives writes one order. A quorum makes decisions safe. A term separates old and new leaders. A lease limits how long a leader may act. A fencing token lets storage reject a stale write.',
          'No timeout can prove a machine is dead. Use timeouts to suspect, then use quorum rules and fencing to act safely.',
          'Use the quiz below to check which rule protects which failure.',
        ],
        keyIdea: 'Quorum + term + fence: safety does not depend on one machine’s belief.',
        hot: ['a', 'b', 'c', 'storage'],
        flow: [f('writer', 'b', 'write'), f('b', 'c', 'copy'), f('c', 'storage', 'commit'), f('token', 'storage', 'token 9')],
        st: [s('storage', 'ok', 'value 43'), s('b', 'info', 'leader · term 8'), s('a', 'off', 'fenced')],
      },
    ],
  },
}
