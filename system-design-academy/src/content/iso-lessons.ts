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
  glossary?: readonly (readonly [term: string, definition: string])[]
  prediction?: {
    question: string
    options: readonly string[]
    correct: number
    explanation: string
  }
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
          'A value is something a program works with: the text “ana@example.com”, the number 34, or the Boolean true. One value can also be an object containing several fields.',
          'Every value has a type. The number 34 can be added to another number. The text “34” only looks like a number; it is a different kind of value.',
          'Think of values as ingredients on a kitchen counter. They are simply there. Nothing has been cooked yet.',
        ],
        keyIdea: 'Values are the facts a program works with, and every value has a type.',
        glossary: [['Type', 'The kind of value you have. For example, 34 is a number, while “34” is text.']],
        st: [s('form', 'info', 'email = ana@…')],
      },
      {
        id: 'names',
        label: 'Names',
        t: 'A variable is a name for a value',
        tag: 'Variables',
        paragraphs: [
          'Instead of repeating the email address everywhere, the program stores it under a name: email = “ana@example.com”.',
          'The name is not the value. It refers to a value, and assignment can make it refer to a different one. Two names can also refer to the same mutable object, so editing that object through either name is visible through both.',
          'Choose names that say what the value means: email, age, totalCents. A name such as x saves typing but costs understanding.',
        ],
        keyIdea: 'A variable names a value so the program can find it again.',
        glossary: [['Variable', 'A name that refers to a value. In age = 34, age is the variable and 34 is the value.']],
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
          'State lets a program continue a job. A function that reads changing state outside its inputs may behave differently on a second call with the same inputs.',
          'The draft in browser memory can disappear on refresh, while the saved account survives. Decide which state needs to last, who owns it, and which changes are allowed.',
        ],
        keyIdea: 'State is remembered information; its history matters.',
        glossary: [['State', 'Information remembered between steps. The form draft and the saved account are two separate pieces of state.']],
        flow: [f('form', 'memory', 'update age')],
        st: [s('memory', 'warn', 'age 34 → 35')],
      },
      {
        id: 'functions',
        label: 'Functions',
        t: 'A function is a named job with inputs',
        tag: 'A named job',
        paragraphs: [
          'A function packages a job. It can take inputs (called arguments), return a result, or perform a side effect. Here validate(form) receives the form values and returns cleaned data or field errors.',
          'Calling a function is like handing ingredients to a cook: the inputs go in, and a result comes back. The caller does not need to know every step inside.',
          'Keep each function focused. A function that validates, saves and sends email is hard to test and hard to reuse.',
        ],
        keyIdea: 'A function’s contract tells its caller what it takes, what it returns, and what it can change.',
        glossary: [['Argument', 'A value given to a function. In validate(form), form is the argument.']],
        add: ['check'],
        flow: [f('form', 'check', 'email, age')],
        st: [s('check', 'info', 'running')],
      },
      {
        id: 'pure',
        label: 'Pure result',
        t: 'A pure function computes without changing state',
        tag: 'No surprises',
        paragraphs: [
          'validate reads the inputs and builds a new object with clean values. It does not edit the form and does not contact another service.',
          'A function like this is pure: its result depends only on its inputs, and it has no side effects. Returning a new object is one option; purity does not require making a copy.',
          'Pure functions are easy to test. You can check the output without setting up a database, a network or a clock.',
        ],
        keyIdea: 'Pure functions only compute; they do not change the world.',
        glossary: [['Pure function', 'A function whose result depends only on its inputs and which has no side effects. Validation can check an age without saving it.']],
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
          'Saving the account and sending a welcome email are side effects. So are updating a shared object or writing a log; a side effect does not have to be permanent.',
          'Side effects are necessary, but they should be visible. A caller must know that a retry might save twice or send two emails.',
          'Keep validate pure. Save the account before requesting the welcome email so you do not send a welcome for an account that failed to save.',
        ],
        keyIdea: 'Side effects are real-world changes; name them and plan for failure.',
        glossary: [['Side effect', 'A change outside the function, such as saving an account or sending an email.']],
        prediction: {
          question: 'Two sign-ups use the same email. Which component should stop the second account from being saved?',
          options: ['The form validator', 'The accounts database', 'The welcome email service'],
          correct: 1,
          explanation: 'The database enforces one account per email when it saves. Both forms can pass validation, but only one insert can succeed.',
        },
        add: ['db', 'mail'],
        flow: [f('clean', 'db', 'save'), f('db', 'mail', 'after save')],
        st: [s('db', 'info', 'saving'), s('mail', 'info', 'sending')],
      },
      {
        id: 'errors',
        label: 'Errors',
        t: 'An error is a result the caller must handle',
        tag: 'A possible result',
        paragraphs: [
          'validate can return clean values even if the email belongs to an existing account. The database enforces a unique email key, and saveAccount translates a conflict into DUPLICATE_EMAIL.',
          'Checking for an existing account before saving is not enough: two requests can both see no match. The database constraint decides which write succeeds.',
          'The caller handles expected errors explicitly. It can check a returned error or catch a thrown exception. A duplicate may lead to account recovery; a temporary outage may warrant a safe retry.',
        ],
        keyIdea: 'Errors are part of the function’s contract, not an accident.',
        glossary: [['Unique constraint', 'A database rule that prevents two records from using the same value, such as the same sign-up email.']],
        add: ['error'],
        flow: [f('db', 'error', 'duplicate', true)],
        st: [s('error', 'err', 'DUPLICATE_EMAIL'), s('db', 'warn', 'insert refused')],
      },
      {
        id: 'boundary',
        label: 'Validate early',
        t: 'Check input at the boundary',
        tag: 'At the edge',
        paragraphs: [
          'In this run age is -2 and the email has no @ sign. Parse the age, check its allowed range, and report which fields need fixing.',
          'Check in the browser for quick feedback and validate again at the server boundary. The server cannot assume every request came from that form.',
          'Apply the same checks to API requests and messages from other services. An email format check can flag typos, but it does not prove that the person owns the address.',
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
          'Different clients can request changes through the same owner. Define allowed transitions, such as pending email → accepted for sending → delivered, so every caller follows the same rules.',
        ],
        keyIdea: 'One authoritative owner per piece of state gives updates a place to share the same rules.',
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
          'With a version check, each writer updates only if the row is still at version 7. After one succeeds and advances it to version 8, the other must reload or report a conflict. Appropriate transaction isolation or a single writer that serializes changes can also prevent the race.',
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
          'Save the account and a pending-email task in the same database transaction. A background worker can retry the email later without creating the account again, even if the app crashed right after saving.',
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
          'Reading the file or writing to storage can spend time waiting on I/O. Resizing is different: it uses CPU time to compute new pixels.',
          'The API can accept a second upload and start it before the first one finishes. The two jobs make progress during overlapping time.',
          'Concurrency is about overlap, even on one core. Parallelism means doing work at the same instant, for example on two cores.',
        ],
        keyIdea: 'Concurrency lets work overlap, especially while one job waits.',
        glossary: [
          ['Concurrency', 'Jobs make progress during overlapping time, like starting a second upload while the first waits for storage.'],
          ['Parallelism', 'Work actually runs at the same instant, like two CPU cores resizing two images.'],
        ],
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
          'Use an atomic increment, a lock around the entire read-modify-write, or a single writer. A lock that covers only the final write still leaves the read unprotected.',
        ],
        keyIdea: 'When two tasks share mutable state, define how the update stays correct.',
        glossary: [['Race condition', 'A result depends on the order or timing of overlapping work. Both workers read 41, then both write 42.']],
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
          'Queue a job ID and a reference to the stored original. Keep both safe across restarts if the API promises that accepted jobs will be processed.',
        ],
        keyIdea: 'A queue decouples arrival from processing.',
        glossary: [['Queue', 'A waiting area for jobs. The upload API adds a resize job; a worker takes it when ready.']],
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
          'The API can reply 202 Accepted with a job ID while the resize is pending. The worker acknowledges the job after storing the result; a queue with a visibility timeout can redeliver it if the worker stops before acknowledging.',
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
          'If new arrivals fall to 500 per second while workers finish 700, the backlog drains by about 200 per second. Matching arrivals exactly leaves no spare capacity to catch up.',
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
          'In an overloaded snapshot, the queue holds 12,400 jobs and the oldest has waited 8 minutes. This snapshot can reflect changing rates over time.',
          'The API still accepts uploads and the workers are busy, but the resizes take much longer to finish.',
          'A queue without a limit turns overload into long waits and growing memory or disk use. Track queue age and time from acceptance to completion as well as length.',
        ],
        keyIdea: 'An unbounded queue stores trouble instead of reporting it.',
        glossary: [['Backlog', 'Jobs waiting to be processed. When uploads arrive faster than workers finish them, the backlog grows.']],
        prediction: {
          question: 'The queue has a limit of 500 jobs and all 500 spots are taken. What should the API tell the next user?',
          options: ['The resize already finished', 'The job was accepted even though it has no slot', 'The service cannot accept the job right now'],
          correct: 2,
          explanation: 'The API refuses the upload before promising to resize it. The user can retry later instead of waiting for a job that was never queued.',
        },
        st: [s('queue', 'err', '12,400 waiting'), s('monitor', 'err', 'age 8 min')],
      },
      {
        id: 'bound',
        label: 'Bound it',
        t: 'A limit forces a visible decision',
        tag: 'Admission control',
        paragraphs: [
          'Set a queue limit, such as 500 jobs. Choose it based on the wait users can tolerate and the memory, storage, or processing cost per job.',
          'It can reject new work, defer it, drop low-priority work, or add capacity. Each choice has a different user impact.',
          'Reject before promising to process the job. HTTP 429 fits rate limiting; HTTP 503 can signal that the service as a whole is out of capacity.',
        ],
        keyIdea: 'A bounded queue makes overload visible and actionable.',
        add: ['reject'],
        flow: [f('api', 'reject', '429 or 503', true)],
        st: [s('queue', 'warn', '500 / 500'), s('reject', 'err', 'not accepted')],
      },
      {
        id: 'pressure',
        label: 'Push back',
        t: 'Backpressure tells the producer to slow down',
        tag: 'Backpressure',
        paragraphs: [
          'Backpressure is a signal back to the producer: “I cannot safely accept more work at this rate.”',
          'The API can return HTTP 429 with Retry-After when a client hits a rate limit, or slow intake by giving producers fewer jobs to submit at once.',
          'Clients should wait at least as long as Retry-After says and spread retries out with a small random delay. Immediate or synchronized retries can cause another overload.',
        ],
        keyIdea: 'Backpressure moves the decision upstream instead of hiding it downstream.',
        glossary: [['Backpressure', 'A signal that asks the sender to slow down because the receiver cannot safely keep up.']],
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
          'Give time-sensitive jobs an end-to-end deadline, such as 30 seconds from acceptance. Time in the queue counts against that budget.',
          'Check the deadline before starting. Record expired work and skip it if the result is no longer useful.',
          'Pass the remaining time or cancellation to downstream calls that support it. Cancellation cannot undo an effect that already happened.',
        ],
        keyIdea: 'A deadline is a time budget; use it to decide when to stop work.',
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
          'Reuse the same idempotency key and make the recipient enforce it. For example, create the result only once at a storage key derived from the job ID.',
          'Retry temporary failures only when the operation is safe to repeat. Limit attempts and wait longer between them to leave capacity for other jobs.',
        ],
        keyIdea: 'Retry is safe only when repeating the side effect is safe.',
        glossary: [['Idempotency', 'Repeating the same request has the same intended effect. Saving again with the same job ID should not create a second image.']],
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
      { id: 'a', label: 'Node A', shape: 'server', x: 2, y: -1 },
      { id: 'b', label: 'Node B', shape: 'server', x: 2, y: 1 },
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
          'The writer sends a change to the leader. The leader adds it to a log: an ordered list of changes that the servers copy. The first proposed change would set the value to 42.',
          'A term is an increasing election number, not a duration. The leader orders proposed writes, but it still needs peers to commit them.',
        ],
        keyIdea: 'A leader gives writes one order, but only while the group agrees.',
        glossary: [['Term', 'The number of an election round. Term 8 is newer than term 7; it does not mean eight seconds.']],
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
          'Node A appends the change to its log and sends it to the followers. B and C both store a durable copy in this run.',
          'For a new entry in A’s current term, A can commit once a majority has stored it, including A itself. It does not have to wait for both followers.',
          'The election rules must preserve committed entries across leadership changes. A copy on a follower does not by itself prove the write was committed.',
        ],
        keyIdea: 'Durable replication and election rules preserve committed writes across failures.',
        add: ['storage'],
        flow: [f('a', 'b', 'copy 42'), f('a', 'c', 'copy 42'), f('a', 'storage', 'apply 42')],
        st: [s('b', 'ok', 'copy 42'), s('c', 'ok', 'copy 42'), s('storage', 'ok', 'value 42')],
      },
      {
        id: 'quorum',
        label: 'Quorum',
        t: 'A majority is two out of three',
        tag: 'The rule',
        paragraphs: [
          'With three nodes, two form a majority. A+B and B+C overlap at B, and any two majorities share at least one voter.',
          'The protocol uses that overlap: each node records at most one vote per term, and election rules ensure the next leader keeps committed entries.',
          'Count voters from the configured membership, even when some are unreachable. Five voters require three; a partition cannot redefine its own majority.',
        ],
        keyIdea: 'In this protocol, a quorum is a majority of the configured voters.',
        glossary: [['Quorum', 'Enough votes to make a decision under the protocol. Here, any two of the three voters are enough.']],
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
          'In a partition, some paths fail while others still work. A can be unable to reach its peers but still reachable by the writer or shared storage.',
          'This three-voter system can resume committing after one node is isolated if the other two can communicate and elect a leader. If no pair can communicate, new commits stop.',
        ],
        keyIdea: 'A partition is a communication failure, not necessarily a crash.',
        glossary: [['Network partition', 'A break in communication. Node A cannot reach B or C, even though all three machines can still be running.']],
        flow: [f('a', 'b', 'no route', true), f('a', 'c', 'no route', true)],
        st: [s('a', 'err', 'alone'), s('b', 'warn', 'cannot reach A'), s('c', 'warn', 'cannot reach A')],
      },
      {
        id: 'minority',
        label: 'Minority stops',
        t: 'A minority must refuse to decide',
        tag: 'Safety first',
        paragraphs: [
          'A is alone and cannot commit or report a successful write. Until it notices the partition, it may still receive a request or append it locally without committing.',
          'Safety means the group never loses a committed write or commits conflicting entries at the same log position. Liveness means valid new writes eventually make progress under the protocol’s connectivity assumptions.',
          'A client stuck on A loses write availability. B and C can resume progress once they elect a leader, without making an unsafe promise to that client.',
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
          'B and C still form a majority. They elect B in term 8 after checking that B’s log is up to date under the protocol’s voting rules.',
          'A higher term identifies a newer election, but a candidate still needs enough votes to become leader. When A learns of term 8, it must step down.',
          'The writer can now send its change to B, which can commit using its own copy and C’s copy even before the network heals.',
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
          'A resumes after a pause and still remembers term 7. It missed the election and believes it is the leader.',
          'A cannot commit another log entry alone, but it may still reach external storage. Without a check there, A could overwrite B’s work even though the election was safe.',
          'This is a split-brain risk at the shared resource. Checking before A sends the write is too early: A can pause again or its request can arrive late.',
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
          'A lease grants permission to act for a limited time. The holder stops conservatively before the grantor can consider the lease expired, unless a renewal succeeds.',
          'The protocol relies on clock and timing assumptions, such as bounded clock drift. After a pause, the holder must check expiry again before continuing.',
          'Even a valid check before sending cannot stop an in-flight write from arriving after expiry. Use a fencing token that the resource checks when applying the write.',
        ],
        keyIdea: 'A lease is bounded by time, and time assumptions can fail.',
        glossary: [['Lease', 'Permission that expires unless renewed, like a time-limited pass to write to storage.']],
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
          'Every new leader receives a token that is larger than every token before it: 7, then 8, then 9. The grant authority issues these in increasing order and can use term numbers if each term grants authority only once.',
          'Storage durably remembers the highest token recorded and checks it atomically with the write. A restart cannot erase the fence, and a delayed write cannot slip between a separate check and update.',
          'B must advance the fence at storage before relying on it. Issuing token 8 elsewhere does not by itself stop storage from accepting token 7.',
        ],
        keyIdea: 'A monotonic token lets the resource reject a stale leader.',
        glossary: [['Fencing token', 'An increasing number that the resource checks. Once storage records token 8, token 7 is too old.']],
        prediction: {
          question: 'Storage has recorded token 8. What happens when the old leader sends a write with token 7?',
          options: ['Storage rejects the write', 'Storage accepts the write because the sender was once leader', 'Storage resets its token to 7'],
          correct: 0,
          explanation: 'Storage compares the numbers where the write would happen. Token 7 is older than token 8, so the newer value stays safe.',
        },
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
          'Fencing orders grants, not individual writes under the same token. Use a separate ordering or deduplication rule if those writes can arrive late or more than once.',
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
          'A leader proposes the write order. Quorum and election rules preserve committed log entries. Terms label elections, leases limit how long permission lasts, and storage checks fencing tokens to reject stale writers.',
          'No timeout can prove a machine is dead. Use timeouts to suspect, then use quorum rules and fencing to act safely.',
          'Use the quiz below to check which rule protects which failure.',
        ],
        keyIdea: 'Quorum + term + fence: safety does not depend on one machine’s belief.',
        hot: ['a', 'b', 'c', 'storage'],
        flow: [f('writer', 'b', 'write'), f('b', 'c', 'copy'), f('token', 'storage', 'token 8'), f('b', 'storage', 'apply 43')],
        st: [s('storage', 'ok', 'value 43'), s('b', 'info', 'leader · term 8'), s('a', 'off', 'fenced')],
      },
    ],
  },
}
