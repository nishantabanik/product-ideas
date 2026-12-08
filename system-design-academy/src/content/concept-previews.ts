import type { ConceptLevel } from './concepts'
import type { FoundationSubject } from './foundations'
import type { TrackId } from './types'

type Beat = [label: string, explanation: string]
export type Preview = {
  title: string
  beats: [Beat, Beat, Beat]
  lesson: string
  component?: string
}

export const CONCEPT_PREVIEWS: Record<TrackId, Record<ConceptLevel, Preview>> = {
  software: {
    Basic: {
      title: 'Ask a program for the weather',
      beats: [['Give it a city', 'You enter Oslo. That is the input.'], ['Follow the recipe', 'The computer runs the saved instructions and asks for a forecast.'], ['Read the result', 'The program turns the reply into a line you can read.']],
      lesson: 'sw-program',
    },
    Intermediate: {
      title: 'Keep photo uploads moving',
      beats: [['Receive an upload', 'The app accepts a photo and records work for later.'], ['Wait in line', 'The queue holds each job until a worker can take it.'], ['Slow new arrivals', 'When the queue fills, the app asks senders to slow down or try later.']],
      lesson: 'sw-concurrency',
    },
    Advanced: {
      title: 'One account, two copies',
      beats: [['Save the new email', 'The main database accepts the change.'], ['Catch up', 'A copy receives the change later, so it may still show the old email.'], ['Read your change', 'A follow-up read can use the main database when it needs the new value.']],
      lesson: 'sw-distributed',
    },
  },
  ml: {
    Basic: {
      title: 'Teach a spam filter by example',
      beats: [['Sort a few messages', 'A person marks which examples are junk and which are safe.'], ['Learn a pattern', 'The program looks for clues that help separate the two groups.'], ['Try a new message', 'Check the filter on mail it never saw while learning.']],
      lesson: 'ml-ai-map',
    },
    Intermediate: {
      title: 'Give a model the same kind of input twice',
      beats: [['Write one rule', 'Define how to count the days since a customer last bought something.'], ['Use it both times', 'Apply the same clock and cut-off when training and answering live requests.'], ['Compare results', 'For the same customer and time, mismatched values reveal a problem.']],
      lesson: 'ml-feature-pipelines',
    },
    Advanced: {
      title: 'Find out what actually lifted clicks',
      beats: [['Notice two changes', 'The ranking changed just as an email campaign brought more visitors.'], ['Compare at the same time', 'Randomly show visitors the old or new ranking during the campaign.'], ['Check the difference', 'Compare clicks and guardrails before crediting the ranking change.']],
      lesson: 'ml-causal-experimentation',
    },
  },
  llm: {
    Basic: {
      title: 'Finish a familiar sentence',
      beats: [['Read the words so far', '“I tied my shoe…” gives the model a starting point.'], ['Pick a likely next piece', 'The model uses learned patterns to choose what fits.'], ['Keep writing', 'It repeats the same step. A plausible reply can still be wrong.']],
      lesson: 'llm-generation-tokens',
    },
    Intermediate: {
      title: 'Check the answer against the policy',
      beats: [['Ask about leave', 'An employee wants to know which rule applies.'], ['Find the evidence', 'Search for the current handbook, not just a page with similar words.'], ['Check the claim', 'Verify that the cited passage actually supports the answer.']],
      lesson: 'llm-rag-evaluation',
    },
    Advanced: {
      title: 'Keep chat replies moving under load',
      beats: [['Queue requests', 'Many people send requests at once, with different prompt lengths.'], ['Share a batch', 'The server groups compatible work and keeps earlier attention calculations for reuse.'], ['Measure the wait', 'Track how long people wait for a first response when memory fills.']],
      lesson: 'llm-inference-scale',
    },
  },
  agentic: {
    Basic: {
      title: 'Help Maya with a duplicate order',
      beats: [['Hear the goal', 'Maya wants one charge returned.'], ['Check the order', 'A tool can read what she actually bought.'], ['Choose the next safe step', 'The assistant can ask for more information or hand off the decision for approval.']],
      lesson: 'agent-workflow-agent',
    },
    Intermediate: {
      title: 'Pick up safely after a crash',
      beats: [['Send a rollout request', 'The agent asks a deployment system to start work.'], ['Lose the reply', 'It crashes before saving whether the request succeeded.'], ['Check before repeating', 'On restart, it checks the real rollout state before trying again.']],
      lesson: 'agentic-durable-execution',
    },
    Advanced: {
      title: 'Compare the evidence behind three answers',
      beats: [['Split the research', 'A coordinator gives three helpers separate questions.'], ['Collect the sources', 'The helpers’ answers agree, but all point to the same article.'], ['Check independence', 'Compare the evidence before treating the agreement as confirmation.']],
      lesson: 'agentic-coordination-patterns',
    },
  },
  cloud: {
    Basic: {
      title: 'Run a daily sales report',
      beats: [['Keep the orders', 'Storage holds yesterday’s sales after the shop closes.'], ['Do the work', 'A rented computer reads the orders and adds them up.'], ['Save the result', 'The report stays available even after the job stops.']],
      lesson: 'cloud-compute-storage',
    },
    Intermediate: {
      title: 'How Kubernetes replaces a missing app copy',
      beats: [['Declare what should run', 'The team asks for three copies of the app.'], ['Replace the missing copy', 'A controller sees only two and asks for a replacement.'], ['Wait for readiness', 'The replacement must be ready before it can serve traffic.']],
      lesson: 'cloud-kubernetes-control-loops',
      component: 'k8s',
    },
    Advanced: {
      title: 'Recover when a region goes down',
      beats: [['Keep a standby', 'A second region holds a copy of the data.'], ['Try a failover', 'The standby still needs the settings and secrets required to start.'], ['Measure recovery', 'Check how long service was down and how much recent data is missing.']],
      lesson: 'cloud-multiregion',
    },
  },
  security: {
    Basic: {
      title: 'Sign in, then open a report',
      beats: [['Show who you are', 'Priya signs in to the reports site.'], ['Ask for a report', 'The site checks whether her account has access to that report.'], ['Get a clear decision', 'Her team’s report can open; a restricted report stays closed.']],
      lesson: 'sec-identity-access',
    },
    Intermediate: {
      title: 'Follow a deleted account through its copies',
      beats: [['Receive the request', 'Maya deletes her account, so the app updates the live database.'], ['Find the remaining copies', 'Archives, analytics and backups may still hold data.'], ['Apply the retention rules', 'Each copy needs a rule for how long it may stay and how it is removed.']],
      lesson: 'sec-data-protection',
    },
    Advanced: {
      title: 'Check whether silence means safety',
      beats: [['Collect audit events', 'The team records actions from each region.'], ['Evaluate the signal', 'The alert rule checks those events for unusual access.'], ['Spot the blind spot', 'If a region stops reporting, silence can mean missing data.']],
      lesson: 'sec-detection-engineering',
    },
  },
}

const FOUNDATION_PREVIEWS: Record<'all' | FoundationSubject, Record<ConceptLevel, Preview>> = {
  all: {
    Basic: { title: 'Open a page from a Linux server', beats: [['Type a command', 'A terminal asks Linux to run a program.'], ['Run it in a container', 'A container packages the program so it starts the same way elsewhere.'], ['Send it over the network', 'The page travels as packets and appears in a browser.']], lesson: 'lx-what-is-linux' },
    Intermediate: { title: 'Find why a service is not answering', beats: [['Check the service', 'A service manager and its log show whether the program is running.'], ['Check the container', 'Published ports and container logs show whether the app is reachable.'], ['Check the path', 'Test the name, the connection, and the web request in order.']], lesson: 'lx-services-logs' },
    Advanced: { title: 'Explain a slow request end to end', beats: [['Measure the host', 'Separate CPU, memory, and disk waiting.'], ['Inspect the limits', 'A container limit can restrict a process the host could otherwise run.'], ['Capture the network', 'A packet trace shows whether the delay is in the connection or the application.']], lesson: 'lx-performance-triage' },
  },
  linux: {
    Basic: { title: 'Run your first commands', beats: [['Open a terminal', 'The shell waits for a command.'], ['Run a command', 'The shell starts a program and shows its output.'], ['Read the result', 'The output and exit status show what happened.']], lesson: 'lx-what-is-linux' },
    Intermediate: { title: 'Bring a service back after a reboot', beats: [['Read the unit', 'The service manager shows how the program should start.'], ['Read the journal', 'The log records why the start failed.'], ['Fix and enable', 'Correct the cause, then enable the service for the next boot.']], lesson: 'lx-services-logs' },
    Advanced: { title: 'Find what slows an API at noon', beats: [['Measure saturation', 'Check CPU, memory, and disk waiting together.'], ['Find the limit', 'Identify which resource is full or waiting.'], ['Change one thing', 'Apply one change and measure again.']], lesson: 'lx-performance-triage' },
  },
  containers: {
    Basic: { title: 'Package an app so it runs the same way', beats: [['Build an image', 'The image bundles the app and its files.'], ['Start a container', 'A container runs the image as an isolated process.'], ['Keep the data', 'A volume keeps files after the container is removed.']], lesson: 'ct-what-is-container' },
    Intermediate: { title: 'Start a web app and its database', beats: [['Define the services', 'Compose describes each container in one file.'], ['Connect them by name', 'A shared network lets one container find the other.'], ['Wait for readiness', 'The app retries until the database accepts connections.']], lesson: 'ct-compose-apps' },
    Advanced: { title: 'Follow a container from command to process', beats: [['Pull the image', 'Image layers become a filesystem.'], ['Create the sandbox', 'The runtime sets up namespaces and limits.'], ['Start the process', 'The kernel runs it as a normal process.']], lesson: 'ct-runtime-internals' },
  },
  networking: {
    Basic: { title: 'Send a message across the internet', beats: [['Find the address', 'DNS turns a name into an address.'], ['Break it into packets', 'The data travels in small pieces.'], ['Reassemble the answer', 'The receiving program puts the pieces back together.']], lesson: 'nw-addresses-packets' },
    Intermediate: { title: 'Make a connection reliable', beats: [['Open the connection', 'TCP starts with a handshake.'], ['Recover from loss', 'Missing data is sent again.'], ['Protect it', 'TLS encrypts the connection and checks the server identity.']], lesson: 'nw-tcp-reliability' },
    Advanced: { title: 'Find where a timeout starts', beats: [['Check the name', 'Confirm the lookup result.'], ['Check the path', 'Test reachability and the port.'], ['Check the conversation', 'TLS and HTTP details show where it stops.']], lesson: 'nw-troubleshooting-captures' },
  },
}

export function previewFor(track: TrackId | 'foundations', level: ConceptLevel, subject?: FoundationSubject): Preview {
  return track === 'foundations' ? FOUNDATION_PREVIEWS[subject ?? 'all'][level] : CONCEPT_PREVIEWS[track][level]
}
