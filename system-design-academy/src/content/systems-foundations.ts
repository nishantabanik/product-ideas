import type { Guide } from './types'

export const SYSTEMS_FOUNDATIONS_SLUG = 'systems-foundations'

export const SYSTEMS_FOUNDATIONS = [
  { title: 'Linux', concept: 'sw-os-processes', chapter: 'linux', summary: 'Run a process and find the file it serves.' },
  { title: 'Containers: Docker & Podman', concept: 'cloud-containers', chapter: 'containers', summary: 'Package the notice and keep its data across restarts.' },
  { title: 'Networking', concept: 'sw-web-request', chapter: 'networking', summary: 'Trace a browser request and find the step that failed.' },
  { title: 'System Design', concept: 'sw-first-system', chapter: 'design', summary: 'Draw the smallest system that meets a real need.' },
] as const

export const SYSTEMS_FOUNDATIONS_GUIDE: Guide = {
  slug: SYSTEMS_FOUNDATIONS_SLUG,
  track: 'software',
  group: 'Software Foundations',
  tier: 'Foundations',
  section: 'Shared learning path',
  title: 'Build and Diagnose a Small Web Service',
  intro: 'Serve a school notice on Linux, put it in a container, then follow a request from browser to reply. Finish by deciding when the design needs another server.',
  outcome: 'You can identify the first failing layer, check the page after a change, and explain why each part of the design exists.',
  labIds: ['SSA0041'],
  chapters: [
    {
      id: 'linux', tag: 'Run', title: 'Start on Linux', summary: 'Find the process, its file, and the port it listens on.',
      blocks: [
        { kind: 'p', text: 'Use a Linux shell with Python 3 and curl. Work in a fresh temporary directory so the server only shares your test file. Keep this terminal open while the server runs.' },
        { kind: 'steps', items: [
          'Run `cd "$(mktemp -d)"` and note the path printed by `pwd`. Run `printf "%s\\n" "Library opens at nine" > index.html`.',
          'Run `python3 -m http.server 8000 --bind 127.0.0.1`. In another terminal, run `curl -i http://127.0.0.1:8000/`. Expect `200 OK` and the notice. The first terminal logs the request.',
          'Find the server with `ps -ef | grep "[h]ttp.server"`. From the test directory, use `ls -l index.html` to inspect the file’s permissions. The server runs as your account and needs permission to read the file.',
          'Press Ctrl+C in the server terminal. Repeat the request; it should now fail to connect even though the file still exists. Restart the server to restore it.',
        ] },
        { kind: 'key', text: 'Check the process, the file, and a request. Each tells you something different.' },
      ],
    },
    {
      id: 'containers', tag: 'Package', title: 'Package and replace a container', summary: 'Separate the image, the running process, and the saved notice.',
      blocks: [
        { kind: 'p', text: 'Start with the test directory from the Linux chapter. The first Podman build pulls a public Python image. Docker uses similar build, run, and port flags; this exercise uses Podman and does not require Docker Desktop.' },
        { kind: 'steps', items: [
          'Create a file named `Containerfile` with these lines:\n`FROM docker.io/library/python:3-alpine`\n`WORKDIR /site`\n`COPY index.html .`\n`CMD ["python3", "-m", "http.server", "8000"]`',
          'Run `podman build -t sda-notice-lab .`, then `podman run --name sda-notice-lab -d -p 127.0.0.1:8080:8000 sda-notice-lab`. The first port is on your machine; the second belongs to the container.',
          'Check `curl -i http://127.0.0.1:8080/` for the notice. If the first request lands before Python starts, retry once, then inspect `podman logs sda-notice-lab`. Stop and remove this exercise’s container with `podman stop sda-notice-lab` and `podman rm sda-notice-lab`.',
          'Edit `index.html` in the test directory. Run the same container command with `-v "$PWD/index.html:/site/index.html:ro,Z"` before the image name. The replacement serves the updated file from the host without rebuilding. Keep the replacement running for the Networking chapter.',
        ] },
        { kind: 'key', text: 'An image supplies the default file. A read-only bind mount makes a host file available across container replacements.' },
      ],
    },
    {
      id: 'networking', tag: 'Trace', title: 'Find where the request stops', summary: 'Tell a name lookup, a refused connection, and an HTTP error apart.',
      blocks: [
        { kind: 'p', text: 'Start the container from the previous chapter if it is not already running. The notice requests stay on your own machine.' },
        { kind: 'steps', items: [
          'On Linux, run `getent hosts localhost`. It checks local name resolution; it does not prove that the name required an external DNS lookup.',
          'Run `curl -v http://127.0.0.1:8080/`. Look for the connection and the HTTP status. This local exercise uses HTTP without TLS. A public HTTPS service would also negotiate TLS before sending the request.',
          'Optional: run `getent hosts example.com` and `curl -Iv https://example.com/` to see name resolution and an HTTPS handshake on a public example site. Skip this if you are offline.',
          'Try `curl -i http://127.0.0.1:8080/missing.html`. Expect `404`: the server received the request and could not find the path. Now stop only the exercise container and retry the original URL. Expect a connection failure, with no HTTP status.',
          'Restart with `podman start sda-notice-lab` and check for the current notice. Leave this container running for the Design chapter. Stop the Python server with Ctrl+C if you left it running.',
        ] },
        { kind: 'quiz', question: 'What did a 404 tell you that a refused connection did not?', options: ['A server answered the request', 'TLS succeeded', 'The original page exists'], answer: 0, explain: '404 is an HTTP response. A refused connection stops before the server can send an HTTP status.' },
      ],
    },
    {
      id: 'design', tag: 'Decide', title: 'Design for the school’s real goal', summary: 'Measure the small design before adding a second server.',
      blocks: [
        { kind: 'p', text: 'Use the running container for the measurements. If you skip the terminal work, trace the request on paper and then try the simulation below.' },
        { kind: 'steps', items: [
          'Draw browser, server, and notice file. Write one requirement: students can open today’s notice before class.',
          'While the service runs, use `curl -sS -o /dev/null -w "%{http_code} %{time_total}\\n" http://127.0.0.1:8080/` a few times. Record the status and response time in seconds. Use a separate request to check that the text is current.',
          'Stop the container and see whether the request still works. If it must stay available during a restart, sketch a second server, a matching notice file, and a traffic switch. Name what could still fail.',
          'Remove the stopped exercise container with `podman rm sda-notice-lab`. Use the Build and Fix exercises below to test a different design under load. Compare capacity, response time, and cost before and after one change.',
        ] },
        { kind: 'key', text: 'Keep one server until the evidence or requirement justifies another. Verify the page after a change, not just the server count.' },
      ],
    },
  ],
}
