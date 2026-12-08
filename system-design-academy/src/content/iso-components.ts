import { TRACK_LESSONS } from './iso'

const CORE_COMPONENTS: Record<string, Record<string, string>> = {
  'sw-values-functions': {
    form: 'Collects what the person typed. The age starts as text, so the program must parse and check it before doing arithmetic.',
    memory: 'Holds the values for this sign-up while it is in progress. Editing a field changes this temporary state; it does not update a saved account.',
    check: 'Inspects the supplied values and returns valid data or validation issues. It can check the format of an email, but it cannot tell whether the address is already registered without looking outside its inputs.',
    clean: 'Holds the result of validation. The caller can use it without editing the original form data.',
    db: 'Keeps accounts after the request ends. The database can enforce unique email addresses even when two requests try to register at the same time.',
    mail: 'Performs a separate side effect. A saved account can exist even if delivery fails, so the app tracks delivery and retries independently.',
    error: 'Carries a failure the caller can act on. An invalid age can be corrected by the learner; retrying the same invalid input will not help.',
    second: 'Represents another writer touching the same account. A version check lets it detect that its copy went stale before it writes.',
  },
  'sw-concurrency': {
    users: 'Produce upload requests. A client can slow down when asked; immediate retries by everyone can make an overload worse.',
    api: 'Accepts or refuses a submission. Once a job is safely queued, it can acknowledge receipt before the resize finishes.',
    queue: 'Holds waiting jobs. It smooths short bursts, but if work arrives faster than workers finish it, the backlog grows.',
    w1: 'Takes one job when ready, resizes its image, and saves the result. A job that cannot finish before its deadline can give up its slot.',
    w2: 'Does the same work independently. A second worker may improve throughput, but it can also contend with the first for shared storage or shared counters.',
    store: 'Keeps the finished image. A stable job ID gives the worker a way to recognise or replace the same result after a retry.',
    monitor: 'Measures how many jobs are waiting and how long the oldest has waited. Age reveals work that has stopped making progress even when the queue is short.',
    reject: 'Shows what happens when admission is refused. Clients should wait as directed, then spread retries out instead of all trying again at once.',
    clock: 'Represents the time budget for a job, including time spent waiting. Pass that budget downstream so cancelled work does not continue out of sight.',
  },
  'sw-consensus-failure-detection': {
    writer: 'Sends changes to the current leader. A timeout does not tell it whether a write committed, so a safe retry may need the same request ID.',
    a: 'Starts as leader in term 7. After losing contact with the majority, it cannot commit new entries on its own.',
    b: 'Starts as a follower and later leads in term 8. It still needs majority confirmation to commit a new entry.',
    c: 'Stores replicated entries and votes in elections. Its vote helps B form a majority when A is isolated.',
    storage: 'Represents a separate resource that applies writes. It must compare the fencing token and apply the write atomically, so an older writer cannot slip in between those operations.',
    clock: 'Tracks when time-limited permission expires. A paused process may wake after that deadline and must not keep acting on its old permission.',
    token: 'Represents an increasing number issued when ownership changes. The resource uses it to reject requests older than the newest token it has accepted.',
    observer: 'Looks for regular heartbeats. Silence raises suspicion but does not distinguish a crashed machine from one that is slow or unreachable.',
  },
}

const expandedComponents = Object.fromEntries(TRACK_LESSONS.map(entry => [entry.slug, entry.components]))

export const ISO_COMPONENTS: Record<string, Record<string, string>> = { ...CORE_COMPONENTS, ...expandedComponents }
