# Writing an isometric concept lesson

The Concepts tab exists to **make the basics stick**, mainly through animated
visuals. Each lesson follows one concrete story from start to failure, in plain
English for a new graduate or a motivated school student.

## Required shape

Every lesson has **8 steps**, always in this order and with these ids:

| id | Purpose |
|---|---|
| `understand` | The everyday problem and the one idea that solves it. |
| `parts` | The pieces in the scene, who owns each, and what each one does. |
| `work` | The normal happy path, in motion. |
| `example` | One concrete worked example with names and, where useful, hypothetical numbers. |
| `limits` | The trade-off: what the idea does not fix. |
| `failure` | What goes wrong. This step carries the lesson's **prediction**. |
| `apply` | What a careful team does about it. This step must show a failed or refused flow. |
| `check` | A short recap. The existing concept quiz appears below it automatically. |

Each step has three paragraphs, 45–80 words each. Total per step: at least 110
words. Do not pad; explain the same idea twice only when the second pass adds an
example or a contrast.

Every lesson has exactly **one prediction**, on `failure`. It asks what happens
next. The next step (`apply`) must contain at least one flow with `err: true` so
"Show what happens" reveals a visible result.

## Facts

- Base the explanation on the seed in `src/content/concepts.ts`: its `core`,
  `mechanism`, `example`, `tradeoff`, `misconception`, `truth`, and `exercise`.
- Do not invent vendor claims, benchmark numbers, prices, or statistics.
- Hypothetical numbers are fine when they are labelled as an example
  ("suppose 900 jobs arrive each second").
- Expand an acronym on first use.
- Prefer one running example across all eight steps over eight unrelated ones.
- Never promise that a technique removes risk. Say what it reduces and what it
  still assumes.

## Scene

- 7–10 nodes. Every node needs a component note.
- Use only these shapes: `cube box small server rack router db bucket commit
  stack layer doc board card gauge folder laptop user team cloud pod shield gear
  queue flag key gate`.
- Coordinates: `x` from 0 to 4.5, `y` from 0 to 4, at least 1.7 units apart.
  Put the request source low-left and the data store high-right.
- Omit `zones` in new lessons. The zone label is anchored at its bottom-left
  corner and can collide with node labels; the scene reads well without one.
- Introduce later nodes with `add`. The test treats every node named in any
  `add` as hidden until that step.
- Every flow endpoint must be a declared node. A flow can point at a node that
  is not visible yet only if it is also added in that step.
- `st` and `hot` must name nodes visible in that step.
- Use `flow(a, b, 'label')` for a normal hand-off and `flow(a, b, 'refused',
  true)` for a failed or refused hand-off.
- Aim for 2–5 flows per step. Keep the label short (1–4 words).

## Coach

- Exactly 5 question/answer pairs per step, in `prompts`.
- Questions must be unique within the lesson.
- Answers are 1–2 sentences, self-contained, and beginner-friendly.
- At least one question should ask what a named component does in this scene.
- Do not answer with "it depends" alone. State the condition, then the result.

## Code shape

```ts
import { flow, makeLesson, status, type LessonEntry } from './kit'

export const SAMPLE_LESSONS: LessonEntry[] = [
  makeLesson({
    slug: 'ml-example',
    summary: 'One sentence that says what the learner will watch.',
    goals: ['Explain ...', 'Spot ...', 'Choose ...'],
    nodes: [
      { id: 'data', label: 'Training data', shape: 'db', x: 0, y: 0, sub: 'past examples' },
      { id: 'train', label: 'Training job', shape: 'gear', x: 2, y: 0, sub: 'fits a model' },
      { id: 'model', label: 'Model', shape: 'cube', x: 4, y: 0, sub: 'learned rules' },
    ],
    zones: [{ id: 'zone', label: 'Training', x: 1, y: -1, w: 4, h: 3 }],
    scenes: [
      {
        step: {
          id: 'understand',
          label: 'Why train',
          t: 'A model learns a pattern instead of following a hand-written rule',
          tag: 'Start here',
          paragraphs: [
            'A rule-based program needs a person to write every condition. That works while the conditions are stable and easy to name.',
            'A learned model takes examples and adjusts internal numbers until its answers fit those examples. The result is a reusable pattern, not a copy of the examples.',
            'The trade-off starts immediately: the model can only learn what the examples show it, so the quality of the data becomes part of the product.',
          ],
          keyIdea: 'A model turns examples into a reusable pattern, so the examples decide what it can learn.',
          glossary: [
            ['Training', 'The process of adjusting a model from examples.'],
            ['Model', 'A stored set of learned numbers that turns inputs into outputs.'],
          ],
          st: [status('data', 'info', 'past examples')],
        },
        prompts: [
          ['What does the model learn from?', 'It learns patterns from the examples in the training data.'],
          ['Is the model a copy of the data?', 'No. It stores learned numbers that generalise from the examples.'],
          ['Why does data quality matter?', 'A pattern can only be learned if the examples contain it.'],
          ['What does the training job do?', 'It adjusts the model numbers to reduce the error on the examples.'],
          ['When is a hand-written rule better?', 'When the conditions are stable, easy to name, and cheap to maintain.'],
        ],
      },
      // ... seven more scenes, ids parts, work, example, limits, failure, apply, check
    ],
    components: {
      data: 'Holds the examples used for learning. Missing or unrepresentative cases become blind spots in the model.',
      train: 'Repeatedly compares predictions with the expected answers and adjusts the model.',
      model: 'Stores the learned numbers used later to answer new inputs.',
    },
  }),
]
```

The `failure` step adds the prediction:

```ts
prediction: {
  question: 'The model sees a customer type it never saw in training. What happens?',
  options: ['It may answer confidently and be wrong', 'It refuses every request', 'It retrains itself automatically'],
  correct: 0,
  explanation: 'The model has no learned pattern for that group. A confident-looking answer can still be unreliable, so monitor outcomes and add representative data.',
},
```

## Validation

From `system-design-academy`:

```bash
npm test -- tests/iso-lessons.test.ts
```

The test checks step ids, prediction placement, coach coverage, component
coverage, visibility, flows, and minimum explanation length. Fix content rather
than weakening the test.

## Quality bar (added after review: no two lessons may look alike)

This content is public. A reviewer will open every lesson and compare scenes.

1. **Design the scene from the topic first.** Decide what the learner must
   *see*: which real-world things exist, what moves between them, what breaks.
   Node labels, shapes, positions, and flows come from that story. Never reuse
   another lesson's node set, layout, or flow pattern.
2. **Nodes name real things from the example** ("Order topic", "Replica B",
   "kube-scheduler"), not abstract roles ("Mechanism", "Evidence").
3. **Use genuine technology icons through `icon:`** when the node is that
   technology. Brand icons: `kubernetes docker containerd helm argo terraform
   ansible prometheus grafana opentelemetry postgresql redis vault nginx aws
   github githubactions git gitlab jenkins linux owasp nodedotjs`. Example:
   `{ id: 'sched', label: 'kube-scheduler', shape: 'cube', icon: 'kubernetes' }`.
   Never attach a brand icon to something that is not that product. Generic
   icons: `users user briefcase code bug rocket shield-check server database
   cloud git-branch workflow layers package boxes file-text folder key-round
   gauge activity network router globe lock bell message-square terminal cpu
   hard-drive search flag settings container eye truck handshake lightbulb
   triangle-alert refresh-cw laptop zap circle-check headset`. Pick the one
   matching the node's meaning.
4. **Shapes suit the thing:** `db` data stores, `queue` queues, `server`/`rack`
   machines, `cloud` remote services, `pod` containers, `gate`/`shield` checks,
   `key` secrets or tokens, `doc` specs and policies, `gauge` measurements,
   `flag` decisions.
5. **Animation must teach.** Each step changes the picture: `add` introduces a
   new part, `flow` shows the hand-off in order, `st` shows state, and the
   failure and apply steps show a refused or broken flow (`err: true`). Steps
   that merely repeat the same flows are not acceptable.
6. **Vary cast size and layout** (7-10 nodes, different grid positions and
   shapes) between lessons in your batch.
7. **Text depth.** Three paragraphs of 55-85 words per step, plain English for a
   school student, define every acronym once, one running example, hypothetical
   numbers only when labelled. Address the seed's `misconception` in `limits`
   or `failure`.
8. Paired concepts with similar titles must tell *different* stories with
   different nodes.

## Foundations track (Linux, Containers, Networking)

Files: `src/content/foundations/<subject>-<level>.ts`. Each exports one `FoundationPack`
(`{ rows, lessons }`), currently empty. For every lesson add **one `FoundationRow`**
(concept text, see `types.ts`) and **one `makeLesson`** with the same `slug`.
Row `options[0]` is always the correct answer. `level` is `Basic`, `Intermediate`, or `Advanced`.

Audience by level:
- **Basic**: no prior knowledge; a school student or a newcomer. Define every term.
  One everyday story, no jargon before it is explained. Show at most 8 nodes.
- **Intermediate**: someone who already uses the tool and now needs to understand and
  fix real situations. Use real commands, outputs, and error messages in the text.
- **Advanced**: experienced engineers. Internals, trade-offs, failure modes,
  performance, security, and decisions. Still tell a concrete story.

Rules:
- Real tool names only where the node truly is that tool (icons `linux`, `docker`,
  `containerd`, `kubernetes`, `nginx`, `prometheus`, `grafana`, `postgresql`, `redis`,
  `opentelemetry`, `vault`, `github`, `githubactions`, `terraform`, `ansible`).
  Podman has no brand icon: use `container` and label the node `Podman`.
- Facts must be well established and not version-specific. Prefer behavior that is
  stable across mainstream distributions. If you are unsure, check the official
  documentation (man7.org, docs.kernel.org, docs.docker.com, docs.podman.io, RFCs, MDN)
  or leave the claim out. Never invent output, flags, or numbers; label example numbers.
- Commands in text use backticks. Keep each command short and correct.
- Every lesson has exactly the 8 steps (understand, parts, work, example, limits,
  failure, apply, check) and follows all earlier rules (prediction on `failure`,
  `err:true` flow on `apply`, 5 unique prompts per step, node notes, spacing, shapes).
- Basic text: 55-85 words per paragraph. Intermediate and Advanced: 55-100.
- Scene design differs between lessons: different nodes, layout, and shapes.
- Make animation teach: `add` introduces a part, flows show order, `st` shows state.
- Run `npm test -- tests/iso-lessons.test.ts src/content/concepts.test.ts` and fix
  failures in your slugs only. The e2e/count tests are updated by the integrator.
