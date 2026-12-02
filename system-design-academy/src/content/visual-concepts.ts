type Signal = 'work' | 'ok' | 'warn'
type NodeKind = 'file' | 'process' | 'memory' | 'client' | 'service' | 'store'
type Position = [x: number, y: number]

export interface VisualNode {
  id: string
  label: string
  kind: NodeKind
  x: number
  y: number
}

interface Scene {
  states: Record<string, string>
  positions?: Record<string, Position>
  flows: { from: string; to: string; label: string; signal: Signal; blocked?: boolean; copies?: number }[]
  metrics: [label: string, value: string][]
}

export interface VisualStep extends Scene {
  chapterId: string
  label: string
  title: string
  tag: string
  paragraphs: string[]
  takeaway: string
  practice?: string
  alternate?: Scene & { option: string; baseline: string; takeaway: string }
}

interface VisualConcept {
  summary: string
  goals: string[]
  nodes: VisualNode[]
  steps: VisualStep[]
}

const flow = (from: string, to: string, label: string, signal: Signal = 'work', options?: { blocked?: boolean; copies?: number }) =>
  ({ from, to, label, signal, ...options })

export const VISUAL_CONCEPTS: Partial<Record<string, VisualConcept>> = {
  'sw-program': {
    summary: 'Type a weather command. Watch your computer open the file, run the code, ask for a forecast, and show the answer.',
    goals: ['Tell a saved file from a running program.', 'Follow input, memory and output.', 'Spot why the same code can fail on another run.'],
    nodes: [
      { id: 'shell', label: 'Terminal', kind: 'client', x: 130, y: 145 },
      { id: 'file', label: 'weather.js', kind: 'file', x: 130, y: 317 },
      { id: 'process', label: 'Running program', kind: 'process', x: 358, y: 242 },
      { id: 'memory', label: 'Working memory', kind: 'memory', x: 584, y: 133 },
      { id: 'service', label: 'Weather service', kind: 'service', x: 584, y: 322 },
    ],
    steps: [
      {
        chapterId: 'understand', label: 'Saved file', title: 'The file exists. Nothing is running yet.', tag: 'Start here',
        paragraphs: ['You saved weather.js. Think of it as a recipe: it tells the computer how to look up the weather, but it does nothing while it sits on disk.'],
        takeaway: 'A saved program is a set of instructions.',
        states: { file: 'Saved on disk' }, positions: { file: [357, 244] },
        flows: [], metrics: [['Running programs', '0'], ['City', 'None'], ['Output', 'Nothing yet']],
      },
      {
        chapterId: 'command', label: 'Type a command', title: 'Tell the computer what to run', tag: 'Your input',
        paragraphs: ['Type node weather.js Oslo in the terminal. Node is the tool that runs JavaScript. Oslo is the city you give the program.'],
        takeaway: 'The command starts the program; the city is its input.',
        states: { shell: 'node weather.js Oslo', file: 'Ready to open' },
        flows: [flow('shell', 'file', 'choose this file')], metrics: [['Tool', 'Node'], ['City', 'Oslo'], ['Output', 'Nothing yet']],
      },
      {
        chapterId: 'mechanism', label: 'Start running', title: 'The computer starts a new process', tag: 'Watch it start',
        paragraphs: ['A process is one running copy of a program. The operating system starts Node and gives this run its own ID and a place to keep working values. Node then reads the JavaScript file.'],
        takeaway: 'One file can be used to start more than one process.',
        states: { shell: 'Command sent', file: 'Instructions loaded', process: 'Process ID: 8421' },
        flows: [flow('shell', 'process', 'start Node'), flow('file', 'process', 'load code')],
        metrics: [['Running programs', '1'], ['Process ID', '8421'], ['File on disk', 'Unchanged']],
      },
      {
        chapterId: 'memory', label: 'Keep the city', title: 'Put Oslo in working memory', tag: 'Inside the program',
        paragraphs: ['The program needs to remember Oslo while it works. It keeps that value in memory, a temporary space for this run. The file on disk does not change.'],
        takeaway: 'The file holds the instructions. Memory holds what this run is working on.',
        states: { file: 'Still on disk', process: 'Reading the city', memory: 'city = Oslo' },
        flows: [flow('process', 'memory', 'save city')],
        metrics: [['City', 'Oslo'], ['Where?', 'In memory'], ['File on disk', 'Unchanged']],
      },
      {
        chapterId: 'apply', label: 'Ask for weather', title: 'Send a request and wait for an answer', tag: 'Follow the message',
        paragraphs: ['The program does not know Oslo’s weather by itself. It sends a request to a weather service. While the message is away, the program is waiting for the network, not doing more math.'],
        takeaway: 'Waiting for another computer is not the same as using the CPU.',
        states: { process: 'Waiting for a reply', memory: 'city = Oslo', service: 'Looking up Oslo' },
        flows: [flow('process', 'service', 'weather for Oslo')],
        metrics: [['Request', 'Sent'], ['Weather', 'Unknown'], ['Output', 'Waiting']],
      },
      {
        chapterId: 'forecast', label: 'Show the answer', title: 'Read the reply and print the forecast', tag: 'See the result',
        paragraphs: ['The service replies with a temperature. The program reads it, turns it into a short line, and writes that line back to the terminal. This normal output is called stdout.'],
        takeaway: 'Input goes in. A result comes back out.',
        states: { shell: 'Oslo: 8°C', process: 'Reads and prints', memory: 'temperature = 8', service: 'Reply: 8°C' },
        flows: [flow('service', 'process', '8°C', 'ok'), flow('process', 'memory', 'keep the result'), flow('process', 'shell', 'print forecast', 'ok')],
        metrics: [['Reply', 'Received'], ['Output', 'Oslo: 8°C'], ['Result', 'Success']],
      },
      {
        chapterId: 'analysis', label: 'Try a failure', title: 'What if the weather address is missing?', tag: 'Try it',
        paragraphs: ['Every run needs the address of the weather service. In this example, the program checks the address first. Try taking it away. The code is the same, but the result changes.'],
        takeaway: 'When something works on one computer and fails on another, check its settings.',
        practice: 'Draw the path from the saved file to the forecast. Mark where the missing address stops it.',
        states: { shell: 'Forecast printed', process: 'Address found', service: 'Weather reply' },
        flows: [flow('process', 'service', 'send request'), flow('service', 'process', 'reply', 'ok'), flow('process', 'shell', 'print forecast', 'ok')],
        metrics: [['Address', 'Set'], ['Request', 'Sent'], ['Exit code', '0 · success']],
        alternate: {
          baseline: 'Address is set', option: 'Missing API URL', takeaway: 'The program prints an error. It never sends a request to the weather service.',
          states: { shell: 'Error: no address', process: 'Stops early' },
          flows: [flow('process', 'shell', 'print error', 'warn')],
          metrics: [['Address', 'Missing'], ['Request', 'Not sent'], ['Exit code', '1 · error']],
        },
      },
      {
        chapterId: 'check', label: 'Finish the run', title: 'The program stops. The file stays.', tag: 'Quick check',
        paragraphs: ['When the process ends, its working memory is freed. The script is still on disk. Run it again and the computer starts a fresh process with fresh memory.'],
        takeaway: 'Follow this order: saved file → running process → input and output → finish.',
        states: { shell: 'Run finished', file: 'Still on disk' },
        flows: [], metrics: [['Running programs', '0'], ['Working memory', 'Freed'], ['File on disk', 'Still there']],
      },
    ],
  },
  'sw-api-contracts': {
    summary: 'An old phone and a new phone use the same shop. Learn how to update the shop without breaking the old app.',
    goals: ['Explain an API contract in your own words.', 'See why a successful reply can break an old app.', 'Try a rollout that keeps both apps working.'],
    nodes: [
      { id: 'old', label: 'Old phone app', kind: 'client', x: 133, y: 145 },
      { id: 'new', label: 'New phone app', kind: 'client', x: 133, y: 315 },
      { id: 'api', label: 'Shop server', kind: 'service', x: 360, y: 235 },
      { id: 'contract', label: 'Reply format', kind: 'file', x: 589, y: 138 },
      { id: 'tests', label: 'Old app test', kind: 'process', x: 589, y: 320 },
    ],
    steps: [
      {
        chapterId: 'understand', label: 'The promise', title: 'The old app expects a price in cents', tag: 'Start here',
        paragraphs: ['An API lets two programs talk. The shop promises to send a field called totalCents. The phone uses the name and knows that 2599 means 25 dollars and 99 cents. That promise is the API contract.'],
        takeaway: 'A contract says what the reply looks like and what the fields mean.',
        states: { old: 'Needs totalCents', api: 'Sends totalCents', contract: '2599 cents' },
        flows: [flow('old', 'api', 'get order 42')],
        metrics: [['Field', 'totalCents'], ['Units', 'Cents'], ['Price on phone', '$25.99']],
      },
      {
        chapterId: 'two-versions', label: 'Meet the new app', title: 'Both phones can be in use at once', tag: 'Meet the clients',
        paragraphs: ['You release a new phone app. Some people install it today. Others still use last year’s version. Both talk to the same shop server.'],
        takeaway: 'Updating the server does not update a phone.',
        states: { old: 'Still in use', new: 'Just installed', api: 'One shared server' },
        flows: [flow('old', 'api', 'old app request', 'work', { copies: 2 }), flow('new', 'api', 'new app request', 'work', { copies: 2 })],
        metrics: [['App versions', '2'], ['Shop servers', '1'], ['Updates', 'At different times']],
      },
      {
        chapterId: 'mechanism', label: 'Break the reply', title: 'The server says OK. The old app still breaks.', tag: 'Watch it break',
        paragraphs: ['The server replaces totalCents with total, now in dollars. It sends 200 OK. The old phone looks for totalCents and cannot find it. The new phone knows about total and works.'],
        takeaway: 'A 200 OK only says the server answered. It does not say the old app understood.',
        states: { old: 'Cannot show a price', new: 'Shows $25.99', api: 'Sends total only', contract: 'total: 25.99' },
        flows: [flow('api', 'old', 'missing old field', 'warn'), flow('api', 'new', 'new field works', 'ok')],
        metrics: [['Server reply', '200 OK'], ['Old phone', 'Broken'], ['New phone', 'Works']],
      },
      {
        chapterId: 'apply', label: 'Keep both fields', title: 'Add the new field without removing the old one', tag: 'Try it',
        paragraphs: ['Keep sending totalCents: 2599. Add total: 25.99 for the new app. Each phone reads the field it knows. Try replacing the old field again to compare what happens.'],
        takeaway: 'An update is backward compatible when older clients still work with it.',
        states: { old: 'Reads totalCents', new: 'Reads total', api: 'Sends both fields', contract: 'totalCents + total' },
        flows: [flow('api', 'old', '2599 cents', 'ok'), flow('api', 'new', '$25.99', 'ok')],
        metrics: [['Old phone', 'Works'], ['New phone', 'Works'], ['Fields sent', '2']],
        alternate: {
          baseline: 'Keep both fields', option: 'Replace the old field', takeaway: 'The new phone works, but the old phone cannot show the price.',
          states: { old: 'Cannot show a price', new: 'Shows $25.99', api: 'Sends total only', contract: 'total: 25.99' },
          flows: [flow('api', 'old', 'missing old field', 'warn'), flow('api', 'new', '$25.99', 'ok')],
          metrics: [['Old phone', 'Broken'], ['New phone', 'Works'], ['Fields sent', '1']],
        },
      },
      {
        chapterId: 'test-replies', label: 'Test an old phone', title: 'Check the old app before you ship', tag: 'Test the promise',
        paragraphs: ['Run the old app against the new reply. Some apps ignore fields they do not know. Others reject any extra field. For those strict apps, keep the old reply or send the new reply only to clients that ask for it.'],
        takeaway: 'Adding a field is only safe if the old app accepts it.',
        states: { old: 'Old app rules', api: 'New reply', tests: 'Checks both formats' },
        flows: [flow('api', 'tests', 'try new reply'), flow('tests', 'old', 'check old rules', 'ok')],
        metrics: [['Check', 'Actual app rules'], ['Old reply', 'Still supported'], ['Ship?', 'After tests pass']],
      },
      {
        chapterId: 'safe-rollout', label: 'Roll out slowly', title: 'Keep the old reply while people update', tag: 'Plan the change',
        paragraphs: ['Keep both formats available. If clients have to ask for a different version, let them switch when ready. Watch how many still ask for the old one. A quiet day is not enough proof that nobody needs it.'],
        takeaway: 'Give clients time to move. Keep a way to undo the rollout if something breaks.',
        states: { old: 'Some users remain', new: 'More users join', api: 'Both formats available', tests: 'Watch usage' },
        positions: { old: [135, 174], new: [135, 314], api: [370, 214], tests: [589, 242] },
        flows: [flow('old', 'api', 'old traffic'), flow('new', 'api', 'new traffic', 'ok', { copies: 3 }), flow('api', 'tests', 'count versions')],
        metrics: [['Old app users', 'Still here'], ['New app users', 'Growing'], ['Undo the change?', 'Possible']],
      },
      {
        chapterId: 'analysis', label: 'Retire the old reply', title: 'Remove the old format only when it is safe', tag: 'Make the call',
        paragraphs: ['Tell clients when the old reply will stop. Check that the clients you still support have switched. In this example they have, so the server can stop sending totalCents.'],
        takeaway: 'Removing a promise is a separate change. Plan it and give notice.',
        practice: 'Imagine changing a price from a number to text. How could you give the new app text while the old app still gets a number?',
        states: { new: 'Supported clients moved', api: 'Sends the new reply', contract: 'total: 25.99', tests: 'Old traffic: none' },
        positions: { new: [129, 226], contract: [589, 145], tests: [589, 313] },
        flows: [flow('api', 'new', '$25.99', 'ok'), flow('api', 'tests', 'no old traffic', 'ok')],
        metrics: [['Old app traffic', 'None observed'], ['Notice', 'Given'], ['Old format', 'Retired']],
      },
      {
        chapterId: 'check', label: 'Check the promise', title: 'Think like the person using the old app', tag: 'Quick check',
        paragraphs: ['Before you change a reply, ask: will the old app still find the right value? A new name, a new unit, or a new type can each change what the app understands.'],
        takeaway: 'Check the old app with the new server, not just the new app.',
        states: { api: 'Candidate reply', tests: 'Check name, type, units' },
        positions: { api: [218, 227], tests: [497, 227] },
        flows: [flow('api', 'tests', 'check the promise', 'ok')],
        metrics: [['Name', 'Check it'], ['Type', 'Check it'], ['Meaning', 'Check it']],
      },
    ],
  },
  'sw-distributed': {
    summary: 'Follow one item’s stock count across three computers. See why a screen can be out of date and what to do when computers lose touch.',
    goals: ['See how a write reaches other copies.', 'Choose where to read after a write.', 'Decide what to do when computers cannot reach each other.'],
    nodes: [
      { id: 'client', label: 'Shop app', kind: 'client', x: 130, y: 231 },
      { id: 'leader', label: 'Main copy A', kind: 'store', x: 360, y: 146 },
      { id: 'near', label: 'Extra copy B', kind: 'store', x: 581, y: 146 },
      { id: 'far', label: 'Extra copy C', kind: 'store', x: 581, y: 320 },
    ],
    steps: [
      {
        chapterId: 'understand', label: 'One copy', title: 'Start with one copy of the stock count', tag: 'Start here',
        paragraphs: ['Your shop has seven mugs left. One computer stores the number. That is easy to understand, but if that computer stops, nobody can ask it how many mugs are left.'],
        takeaway: 'With one copy, one failed machine can stop the whole shop from reading this number.',
        states: { client: 'Asks how many mugs', leader: '7 mugs' },
        positions: { leader: [503, 224] },
        flows: [flow('client', 'leader', 'how many?'), flow('leader', 'client', '7 left', 'ok')],
        metrics: [['Copies', '1'], ['Stock', '7 mugs'], ['Can another copy answer?', 'No']],
      },
      {
        chapterId: 'extra-copies', label: 'Add copies', title: 'Give two more computers a copy', tag: 'Watch it grow',
        paragraphs: ['A is the lead copy, or leader. B and C hold extra copies, called replicas. A sends the same starting count to both. The shop can now read the number from more than one machine.'],
        takeaway: 'Replication means keeping the same data on more than one computer.',
        states: { client: 'Reads from the shop', leader: '7 mugs · leader', near: '7 mugs', far: '7 mugs' },
        flows: [flow('leader', 'near', 'copy 7', 'ok', { copies: 2 }), flow('leader', 'far', 'copy 7', 'ok', { copies: 2 })],
        metrics: [['Copies', '3'], ['Stock', '7 on all copies'], ['Write target', 'A']],
      },
      {
        chapterId: 'mechanism', label: 'Save a change', title: 'A saves the sale first', tag: 'Follow a write',
        paragraphs: ['Someone buys a mug. A stores the new count: six. In this example, A tells the shop “saved” right away. B and C do not have to reply before A says that.'],
        takeaway: 'Here, “saved” means A has the new count. It does not mean every copy has it.',
        states: { client: 'Sale saved', leader: '6 mugs · saved', near: '7 mugs', far: '7 mugs' },
        flows: [flow('client', 'leader', 'sell 1 mug'), flow('leader', 'client', 'saved on A', 'ok')],
        metrics: [['A', '6 mugs'], ['B and C', '7 mugs'], ['Who confirmed?', 'A only']],
      },
      {
        chapterId: 'copy-delay', label: 'Watch the delay', title: 'One copy catches up before the other', tag: 'Watch it move',
        paragraphs: ['A sends six to B and C. B gets the update first. C still has seven. The time it takes for another copy to catch up is called replica lag.'],
        takeaway: 'Copies do not all change at the same time.',
        states: { client: 'Sale already saved', leader: '6 mugs', near: '6 mugs · caught up', far: '7 mugs · behind' },
        flows: [flow('leader', 'near', 'update arrived', 'ok', { copies: 2 }), flow('leader', 'far', 'update is slow', 'warn')],
        metrics: [['A', '6 mugs'], ['B', '6 mugs'], ['C', '7 mugs']],
      },
      {
        chapterId: 'apply', label: 'Read after a sale', title: 'Why does the screen still show seven?', tag: 'Try it',
        paragraphs: ['The shop asks C right after the sale. C says seven because it has not caught up. Switch the read to A. Now the shop sees the change it just made.'],
        takeaway: 'If a person needs to see their own change, read from a copy that has it.',
        states: { client: 'Screen: 7 mugs', leader: '6 mugs', near: '6 mugs', far: '7 mugs · behind' },
        flows: [flow('client', 'far', 'read C'), flow('far', 'client', 'old count: 7', 'warn')],
        metrics: [['Read from', 'C'], ['Screen', '7 mugs'], ['Most recent count', '6 mugs']],
        alternate: {
          baseline: 'Ask copy C', option: 'Ask the leader', takeaway: 'A has the sale, so it returns six. The shop sees its own change.',
          states: { client: 'Screen: 6 mugs', leader: '6 mugs', near: '6 mugs', far: '7 mugs · behind' },
          flows: [flow('client', 'leader', 'read A'), flow('leader', 'client', 'new count: 6', 'ok')],
          metrics: [['Read from', 'A'], ['Screen', '6 mugs'], ['Most recent count', '6 mugs']],
        },
      },
      {
        chapterId: 'network-break', label: 'Lose the link', title: 'Now C cannot reach A or B', tag: 'See what fails',
        paragraphs: ['A and B can still talk to each other. The link to C is broken. This is called a network partition. C cannot ask the other two whether an item was sold.'],
        takeaway: 'Silence is not proof that the other computers stopped. They may still be taking orders.',
        states: { client: 'Trying to reach C', leader: 'A can reach B', near: 'B can reach A', far: 'Out of touch' },
        positions: { leader: [300, 137], near: [535, 137], far: [585, 330] },
        flows: [flow('leader', 'near', 'still connected', 'ok'), flow('leader', 'far', 'link broken', 'warn', { blocked: true }), flow('near', 'far', 'link broken', 'warn', { blocked: true })],
        metrics: [['A and B', 'Connected'], ['C', 'Cut off'], ['C can check stock?', 'Not with A or B']],
      },
      {
        chapterId: 'analysis', label: 'Decide what to do', title: 'Should C accept a sale on its own?', tag: 'Try it',
        paragraphs: ['Say only one mug is left. If C accepts a sale on its own while A sells the same mug, two people can pay for one mug. Asking two of the three computers to agree is one way to stop the lone copy from confirming a sale.'],
        takeaway: 'Rejecting the sale protects the stock count, but that customer has to wait or try again.',
        practice: 'Choose a rule for a product page and another for checkout. When is a slightly old count okay? When must the sale wait?',
        states: { client: 'Sale not confirmed', leader: '1 mug · can reach B', near: '1 mug · can reach A', far: 'Alone · says no' },
        positions: { leader: [300, 137], near: [535, 137], far: [585, 330] },
        flows: [flow('near', 'far', 'link broken', 'warn', { blocked: true }), flow('client', 'far', 'buy last mug'), flow('far', 'client', 'try again', 'warn')],
        metrics: [['Votes needed', '2 of 3'], ['Votes at C', '1'], ['Sale at C', 'Rejected']],
        alternate: {
          baseline: 'Wait for agreement', option: 'Accept locally', takeaway: 'C says yes. If A also sold the last mug, the shop now has two sales for one mug.',
          states: { client: 'C says sale is saved', leader: '0 · sold on A', near: '0 · knows about A', far: '0 · sold again on C' },
          positions: { leader: [300, 137], near: [535, 137], far: [585, 330] },
          flows: [flow('leader', 'near', 'first sale', 'ok'), flow('client', 'far', 'second sale'), flow('far', 'client', 'sold again', 'warn'), flow('near', 'far', 'link broken', 'warn', { blocked: true })],
          metrics: [['Votes needed', '1'], ['Sales', '2 for 1 mug'], ['Fix later?', 'Someone loses out']],
        },
      },
      {
        chapterId: 'reconnect', label: 'Join up again', title: 'The link is back. Now catch up.', tag: 'Recover',
        paragraphs: ['Use the choice where C did not sell alone. When the link comes back, C can copy the latest stock count. If both sides had sold the mug, copying a count would not fix the two orders. The shop would still have to handle the conflict.'],
        takeaway: 'Getting the network back is not the same as undoing a bad sale.',
        states: { leader: '0 mugs', near: '0 mugs', far: '0 mugs · caught up' },
        flows: [flow('leader', 'far', 'copy latest count', 'ok', { copies: 3 })],
        metrics: [['Network', 'Connected'], ['Stock copies', 'Match again'], ['Orders', 'No double sale']],
      },
      {
        chapterId: 'check', label: 'Pick the right rule', title: 'A wrong number is not always equally costly', tag: 'Quick check',
        paragraphs: ['A like count can be a little old and still be useful. A shop should not sell its last mug twice. Pick the rule that fits what the user is trying to do.'],
        takeaway: 'Ask what happens if a copy is late or out of reach, and choose a rule from there.',
        states: { client: 'Reads the count', leader: '0 mugs', near: '0 mugs', far: '0 mugs' },
        flows: [flow('leader', 'client', '0 left', 'ok')],
        metrics: [['Copies', '3'], ['Reads', 'May be old'], ['Last-item sale', 'Must be safe']],
      },
    ],
  },
}
