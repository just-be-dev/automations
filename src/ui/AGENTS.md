# Foldkit UI

## Project-specific instructions

These instructions apply to `src/ui/` and its descendants. The UI uses Foldkit, a framework built on Effect-TS and architected like Elm.

- Do not vendor the Foldkit repository or offer to add a subtree. Import from installed npm packages.
- Keep runtime boot in `src/ui/entry.ts` and the definitions it boots in their own modules (see Layout below). Server code lives outside `src/ui/` (see the root `AGENTS.md`). Alchemy runs the Vite build for the Studio Worker on deploy and the Vite dev server under `alchemy dev`. `bun run build` is only a local check.
- Keep Foldkit architectural lint rules scoped to `src/ui/`.
- Use installed package types and upstream source at the `foldkit@<installed-version>` GitHub tag, not `main`. Source and examples are authoritative when these conventions or online docs disagree with the installed APIs.

## Behavior to keep

- `route.ts` maps `/` to the overview, `/?automation=<id>` to the studio, and `/?automation=<id>&run=<runId>` to a run's page. Every page change bumps the model's `revision`, so the previous page's polls and late replies are dropped.
- A run page shows the snapshot the run executed, never the planner's progress or the draft. A plain click on a run link on the overview or in the studio opens the run in a side panel instead (`maybeRunPanel`). The panel and the run page share the `OpenRun` state, and changing pages closes the panel.
- Agent replies render through `components/markdown.ts`, which builds elements from marked's tokens and never sets HTML. Raw HTML shows as text, and links open only web and mail addresses.
- People using the studio don't read JSON. Step results render through `components/record.ts` as labelled fields with readable dates, and run views never show raw JSON. The draft's JSON toggle is for designing.
- The hub shell (`/_hub/shell.js` with `data-layout="sidebar"`) draws the platform's one sidebar; the studio draws none, on any screen size, and its page is only the panel: the `h-12` header and the content. `hub-nav.ts` derives what the shell lists under Automations from the Model (`hubNavOf`) and publishes it as a `HubNav` (agents' `docs/hub-shell.md`) with `navigation: "history"`; `subscription.ts` publishes it again only when it changes, and maps the shell's `hub:action` back to a Message (the Automations group's + is `ClickedNewAutomation`). The shell pushes history and fires `popstate` for its links, so they reach `ChangedUrl` like any other navigation.
- The hub page that frames the studio on its own origin (the hub's `docs/frames.md`) draws a rail of the studio's main sections: Overview (`/`), Templates (`/templates`) and Agent traces (`/traces`). `capabilities.ts` declares them as read-only `sidebar` capabilities of the vendored `@just-be/hub-app` (with the hub nav's Lucide icons, as SVG documents from `iconDocument`), and `entry.ts` serves them with `Frame.serve`, which does nothing outside a frame. Running one queues the `ClickedLink` a link to its page sends, which the `hubSections` subscription delivers, so it navigates with the client router and an open form still holds the page. Their paths come from `route.ts`; keep them base-free.
- One build serves at `/` on the studio's own host and under `/automations/` or `/automations@<stage>/` in the hub's frame, which puts its own `<base>` ahead of `index.html`'s `<base href="/">`. `base-path.ts` reads it at runtime. Routes see paths without it (`entry.ts` strips the URL for `init`, url changes and link clicks). Every URL the studio hands the browser goes through `withAppBase`: history pushes (`NavigateInternal`, `NavigateToTemplates`), API requests (`api.ts`), internal `h.Href`s and the `HubNav` hrefs. Keep `route.ts`'s href builders base-free, and keep asset URLs relative (Vite's `base: "./"`).
- In the hub's frame the hub tells the studio its layout with `data-hub-layout` on `<html>`: `"sidebar"` while its sidebar shows, `"sheet"` while its floating button does. The studio draws no navigation either way. The `hub-fab:` variant in `styles.css` matches where the floating button sits over the studio (below 768px with the shell in the page, or `"sheet"` in the frame): footers that start at the left edge reserve its lane with it.
- The studio has no entities page. People look at entities in entity-store's own app (entity-store.just-be.dev, Entities in the hub's sidebar); link there when a page needs to send someone to an entity.
- The platform's assistant lives in the hub shell's drawer, not in this app. The studio hands people to it with `OpenAssistant` (`hub:open` with a prompt from `domain/assistant-prompt.ts`) and never drives it. An idle studio page watches the open automation (`WatchAutomation`, its own `automationWatch` chain) so planner work the assistant starts shows up; a watch that finds nothing new changes nothing, and one never replaces a notice while an action is working.
- The draft marks what the agent's latest reply changed from the `changes` its exchange recorded, and `replyChanges` keeps only what still differs from the saved version, so saving clears the marks and a reload keeps them. Run views never show them.
- Tag an operation or result "Simulated" from `GET /api/connections` for operations and from the record's `simulated` for results, never from the registry alone.
- `public/_headers` sets the CSP for static assets.

## Layout

The app follows [Foldkit's project organization](https://foldkit.dev/patterns/project-organization):

- `entry.ts` boots the runtime. `main.ts` holds the root `init`; `model.ts`, `message.ts`, and `command.ts` hold the root Model, Messages, and Commands. `route.ts` maps URLs to pages.
- The root app owns the studio and the run page, because both share the open automation and the run panel. Its update and view are split by area: `update/` (`update.ts` is the matcher; `navigation.ts`, `studio.ts`, and `open-run.ts` are the transitions it calls, and `assistant.ts` hands the person to the hub's assistant) and `view/` (`view.ts` is the page shell; `studio.ts` (the draft, with the planner's progress in its status line), `permissions.ts`, `workflow.ts`, `run.ts` (with `run-checklist.ts`, the run's steps as a checklist, and `step-summary.ts`, each step's mark and plain-words summary), and `task.ts` are its parts; `operation.ts` (an operation's icon, title, and tags) and `shared.ts` hold pieces several of them use). Import each folder through its `index.ts`. `hub-nav.ts` and `subscription.ts` hold what the studio tells the hub shell's sidebar, and `capabilities.ts` the sections it offers the hub's rail.
- `page/` holds the Submodels: `page/overview/`, `page/templates/`, and `page/traces/` (a debug page for agent traces). Each owns its `model.ts`, `message.ts`, `init.ts`, `update.ts`, `command.ts`, `view.ts`, and its `story.test.ts` and `scene.test.ts`. Import them as namespaces from `page/index.ts` (`Overview.update`, `Templates.Model`). A page never imports the root app; keep barrel dependencies pointing inward.
- `change/` is the manual change-confirmation dialog, using `components/change-proposal.ts`.
- `domain/` holds pure business modules, each with its Schema and operations, imported as namespaces from `domain/index.ts` (`AutomationId.isValid`, `TaskAnswer.fromForm`, `AssistantPrompt.newAutomation`).
- Shared leaves that know nothing about the root app: `api.ts` (HTTP helpers for Commands), `theme.ts` (Flags and the saved theme), `lib/` (`cn`, `icon`, `componentName`, text formatting, dates), and `components/` (`record.ts` plus the vendored foldcn components in `components/ui/`).
- Root `story.test.ts` and `scene.test.ts` cover the studio, run pages, and flows that cross pages. `fixtures.ts` is shared test data.

## Styling and foldcn

The UI is styled with Tailwind CSS v4 and [foldcn](https://foldcn.elianiva.com), a shadcn-style registry of copy-paste Foldkit components. Agent docs live at https://foldcn.elianiva.com/llms.txt, and every page has a Markdown twin at `/docs/<name>.md`.

- Vendored components live in `src/ui/components/ui/`, and `cn` and `icon` live in `src/ui/lib/`. Import them through the `@/` alias, which maps to `src/ui/` in `tsconfig.json` and `vite.config.ts`. This project owns the copies, so edit them as needed. `trace.ts` isn't from foldcn: it comes from `src/ui/components/ui/trace.ts` in [just-be-dev/cafe-stack](https://github.com/just-be-dev/cafe-stack), with its `trace-shimmer` utilities in `src/ui/styles.css`.
- Add a component with `bunx shadcn@latest add @foldcn/<name>`. `components.json` already registers the namespace. Review the diff afterwards, because the CLI may also edit `src/ui/styles.css` or `package.json`.
- Never install the `@foldcn/foldcn` base item. It pins older `foldkit`, `@foldkit/ui`, and `effect` versions that conflict with the exact pins here. Its theme mapping is already in `src/ui/styles.css`.
- Theme tokens are the CSS variables in `src/ui/styles.css`. They follow the product mock on warp.co (its `.warp-dash` theme): white panels on a `sidebar` surface, near-black `primary`, part of the Radix sand scale (`sand-2` to `sand-12`) for secondary text and icon tiles, Radix blue for `signal` and `ring`, `brand` for the avatar, `hover` for row highlights, plus `success`, Radix orange `attention` for a run step waiting on someone or a clock, and `dev` for controls only local development offers, such as Resume now. Cards sit on the `shadow-card` ring shadow rather than a border, and `icon-tile` draws the mock's lit sand icon square. The workflow view follows the onboarding card on warp.co/it: run inputs and step references render as neutral `chip` tags, and steps hang off a thin `rail` line drawn by the `rail-item` and `rail-start` utilities. Dark mode follows `prefers-color-scheme` unless the header's theme toggle sets `data-theme` on `<html>`; the `dark:` variant and `@variant dark` cover both, so never key styles on the media query directly. `src/ui/theme.ts` owns the saved choice (read at boot as Flags, written by the `ApplyTheme` Command), and `public/theme.js` applies it before first paint; keep their storage key and values in sync. Use tokens such as `bg-card` and `text-muted-foreground` instead of raw colors.
- Fonts are self-hosted through Fontsource and imported in `entry.ts`. Inter and IBM Plex Mono stand in for Warp's proprietary Macan and Berkeley Mono. The CSP in `public/_headers` allows only `font-src 'self'`, so don't load fonts or stylesheets from a CDN.

## Component names in the DOM

Tailwind classes don't say which view drew an element, so every named view marks the root element it returns with `data-component`: the function's name in kebab-case, without `View`. Add it with `componentName` from `lib/component.ts`: `headerView` adds `componentName("header")` and `runPanelView` adds `componentName("run-panel")`. In devtools, find one with `[data-component="run-panel"]`.

- List it first among the root's attributes. On a keyed list item, it goes in the keyed element's attributes.
- Keep names unique among views that can render together. If two would collide, rename one of the functions so the name it derives stays distinct, as `record.ts` prefixes its helpers with `record`.
- A view that builds different markup per branch (a `match` whose arms build elements) marks each arm's root with the same name. A view that only picks between other views, or returns text or an array, has no root of its own and adds nothing.
- When the root comes from a foldcn component, pass `componentName` through the component's root hook: `attributes` on `button`, `badge`, `Empty`, the chat `Message`, and `Dialog.styledViewInputs`, and `wrapperAttributes` on `input`. If a vendored component has no hook for its root element, add one. Never put it on an inner element, such as the `<textarea>` that `textarea`'s `attributes` reach.
- Page Submodel views take the page's name (`overview`, `templates`). The root `view` is `app`, and `pageView`'s `<main>` is `page`.
- To make an inline part of a view findable, extract it into a named view rather than tagging an anonymous element.
- Use an attribute, not a class. Foldkit keeps only the last `h.Class` on an element, so a name added in its own `h.Class` would silently drop the element's styles, and a class invites styling.
- `data-component` is for finding views while debugging. Don't style against it or query it in tests; Scene tests use accessible locators. foldcn components keep their own `data-slot`, which their styles read.

Upstream paths below are relative to [the Foldkit repository at `foldkit@0.171.1`](https://github.com/foldkit/foldkit/tree/foldkit@0.171.1), not this project:

- `examples/`: runnable examples for idiomatic patterns.
- `packages/foldkit/src/`: framework source and API signatures.
- `packages/typing-game/client/src/` and `packages/website/src/`: production apps for Submodels and OutMessage patterns.

Read https://foldkit.dev/ai/overview.md and https://foldkit.dev/llms.txt for online references.

## After a Foldkit upgrade

The conventions below are adapted from the upstream `FOLDKIT.md` for Foldkit **0.171.1**. Whenever Foldkit is updated, refresh them in the same change:

1. Determine the installed version from `node_modules/foldkit/package.json`.
2. Fetch `packages/create-foldkit-app/templates/base/FOLDKIT.md` from the matching `foldkit@<version>` tag: `https://raw.githubusercontent.com/foldkit/foldkit/foldkit@<version>/packages/create-foldkit-app/templates/base/FOLDKIT.md`. For a canary version, use the full source commit named by its version instead of a release tag.
3. Refresh the conventions between the markers below from that template. Adapt upstream repository paths to online references and omit scaffolder ownership, vendoring, and subtree-upgrade instructions. Do not recreate a separate project `FOLDKIT.md`.
4. Preserve this project's instructions and upgrade procedure above the markers. Update the recorded version and release-tagged links, and check the conventions against the installed APIs.

<!-- BEGIN upstream Foldkit conventions -->

## Project Conventions

- Foldkit is tightly coupled to the Effect ecosystem. Do not suggest solutions outside of Effect-TS.
- Model fields must be Schema types (the model is a schema). Plain TypeScript types are fine elsewhere (function return types, local variables, etc.).
- Use full names like `Message` (not `Msg`), and `withReturnType` (not `as const` or type casting).
- Declare every variant together: `defineMessageUnion()` for Messages, `defineTaggedUnion()` for other domain unions, and `defineRouteUnion()` for Routes.
- Keep constructors on their union: `Message.ClickedSubmit()`, `FetchState.Ok({ data })`, and `AppRoute.Home()`.
- Use `taggedStruct()` only when the variants cannot be declared together, such as a recursive union.
- Push back on any direction that violates Elm Architecture principles: unidirectional data flow, messages as facts (not commands), model as single source of truth, side effects confined to commands. If a prompt suggests mutating state, imperative event handlers, or two-way bindings, flag the issue and propose the idiomatic Foldkit approach.
- Never use `NoOp`. Every message must describe what happened. A command's result message is named from the command, not from the fact it reports, whether or not it carries a payload: `LockScroll` → `CompletedLockScroll`, `DetermineStartTime` → `CompletedDetermineStartTime` (never `DeterminedStartTime`).

## Foldkit Patterns

### Update

`init` and `update` both return a record with the next Model and optional Commands. Inline the return type when the matcher is its only use:

```ts
const update = (model: Model, message: Message) =>
  Message.match<Update.Return<Model, Message>>(message, {
    ClickedIncrement: () => ({
      model: modifyFields(model, { count: (count) => count + 1 }),
    }),
  });
```

Create an `UpdateReturn` alias when another matcher, helper, or exported signature reuses the type. The match generic constrains the whole update, so do not repeat the return annotation on the function.

Update, init, boot, and component helper producers return `{ model }` when they statically create no Commands. When they compute a Commands collection, return it directly without checking whether it is empty. Never write the literal `commands: []`; `foldkit/no-empty-commands-array` enforces this producer convention.

When composing one of those results, bind the whole result to a value named after the operation and access its fields through that value. Use `homeInit`, `dialogClose`, or a trailing underscore such as `init_` when the operation name collides with the function. Do not destructure or rename `model`, `commands`, or `outMessage`. Dot access does not prevent someone from ignoring `outMessage`; it keeps the operation and all of its returned fields visible together. Name a child fold's `write` parameter after the next child Model, such as `nextSettings`.

Pass optional Commands directly to APIs that accept them: `Command.mapMessages(homeInit.commands, toParentMessage)`. Use `result.commands ?? []` only when the next operation requires a concrete array for spreading, concatenating, execution, or an assertion.

Use `Update.Return<Model, Message>` when an update cannot emit an OutMessage. It prevents a result containing an OutMessage from entering code that would keep only its Model and Commands. A result with no `outMessage` can still be used where `Update.ReturnWithOutMessage<Model, Message, OutMessage>` is expected. The missing field means that update emitted no OutMessage.

Use `Update.foldChildInit` for one child `init` or `boot` result. Use `Update.foldChildInits` when several child results enter one parent Model. Both lift child Commands and handle child OutMessages. Use `Update.foldChild` for a child update that receives input, or `Update.foldChildStep` for a child helper that receives only its Model. Keep route-gated initialization or Model-only child construction separate when there is no shared set of child results to fold.

Use `Update.combine` when a later Step should receive the Model produced by an earlier Step. It takes two or more Steps. Do not wrap one Step in `Update.combine`; call that operation directly. Name an inline Step parameter `stepModel`; it contains the Model produced by the preceding Step.

When the OutMessage is already known while constructing a new result, include it directly: `{ model, commands, outMessage }`. Use `Update.withOutMessage` when attaching an OutMessage to an existing plain return or when the value has the type `OutMessage | undefined`. Pipe an existing return into the helper: `pipe(dialogClose, Update.withOutMessage(outMessage))`. When constructing the plain return in the same expression, pass it first: `Update.withOutMessage({ model, commands }, outMessage)`.

Add `toParentOutMessage` only when at least one child OutMessage should continue to the current Submodel's parent. For partial forwarding, match every child variant and return `undefined` for the variants that stop here. Omit `toParentOutMessage` when every variant stops here. `foldOutMessage` still handles each variant locally, including variants that continue upward. Never write `toParentOutMessage: () => undefined`.

When a `foldChildInits` entry can derive or forward an OutMessage, add `resolveOutMessage` to construct one parent OutMessage from the named OutMessages after every local fold completes. Combine their information when both results matter; choosing one discards the other. The callback also receives the final Model. If that Model alone contains everything needed, use local folds and attach a parent OutMessage afterward with `Update.withOutMessage`.

Use `modifyFields()` from `foldkit/struct` for immutable model updates. Never spread or `Object.assign`.

### View

Every view receives `h`, the typed Html builder, as its last parameter (`view: (model, h) => ...`; `Submodel.defineView` passes the child's own). Never construct a builder; reach for `h.div`, `h.OnClick`, etc. off the parameter, and give extracted view helpers an `h: HtmlBuilder<Message>` last parameter that callers thread through. Only where no builder is in scope, typically module scope, use `inertHtml` from `foldkit/html`, aliased `ih` so the two builders stay distinguishable. Use `h.empty` (not `null`) for conditional rendering, the union's own exhaustive `match` (`EditorMode.match(model.mode, {...})`) for discriminated unions, and `Array.match` for lists that may be empty.

Keys are for mapped list items only: key each row by a stable Model identifier (`h.keyed('li')(item.id, [], [...])`), never by array position, and never derive a key from displayed data. Never key branches; the build gives each view function's output its own identity, so branch switches replace DOM automatically. When switching an inline same-tag ternary must reset DOM state, extract each arm into its own named view function.

Omit the children argument when an element has none: `h.div([h.Class('divider')])`, never `h.div([h.Class('divider')], [])`. The same holds for `keyed`: `h.keyed('li')(key, [attrs])`, never `h.keyed('li')(key, [attrs], [])`. Attributes stay required on element builders, so `h.div([])` is an element with neither. Sibling elements that end up at different arities are expected and fine; void elements like `h.img` have always read that way.

### Commands

Define a Command with `Command.define(name, { args, messages, execute })`; omit `args` when the Command takes none. Assign definitions to PascalCase constants. Never inline in pipe chains. Name the effect `execute` performs, not the later Model transition caused when update handles its result: a timer that only waits before update starts a dismissal is `WaitBeforeDismissal`, not `DismissAfter`. Commands catch all errors via `Effect.catch(() => Effect.succeed(Message.FailedX(...)))` so side effects never crash the app. Definitions live colocated with the update function that returns them.

Command args contain values already present in the Model or Message. Calling `Date.now()`, `crypto.randomUUID()`, or another source of time or randomness while preparing a Command happens before the Command executes, whether the call appears directly in the args object or its result is assigned to a local variable first. Obtain those values in `execute` and return them in the result Message.

For the with-args shape, see upstream `examples/weather/src/main.ts` or `examples/kanban/src/command.ts`. For an argless DOM-side-effect Command, the argless form in `examples/kanban/src/command.ts` (`FocusAddCardInput`) is the canonical reference.

For DOM operations (focus, scroll, modals, scroll lock), Foldkit ships a `Dom` module. For time, randomness, UUIDs, and delays, use Effect's APIs directly (`Clock`, `Random`, `SecureRandom.SecureRandom`, `Effect.sleep`). Import `SecureRandom` from `effect/crypto` and provide `BrowserCrypto.layerSecureRandom` when using its service in the browser. Don't reach for raw `document.querySelector`, `setTimeout`, `Date.now()`, or `Math.random()`.

### File Organization

Keep the runtime boot separate from the pure definitions. `src/entry.ts` calls `Runtime.makeApplication`, then `Runtime.run` for a client-rendered app or `Runtime.hydrate` for an SSR or SSG app. A client-rendered app references that entry from `index.html`. An SSR or SSG app names it in `ssr.clientEntry` in `vite.config.ts`, imports CSS from it, and exports `renderDocument` from `src/entry.server.ts` to produce the complete document. Its source tree has no `index.html`.

For a small app the definitions all fit in one `src/main.ts`. Split a unit into its own file when it has _both_ a distinct reason to change _and_ a name you'd give it unprompted: the pure domain core into `timer.ts` or `domain.ts`, the view into `view.ts` (or a `components/` directory), a Command's owned resource into its own module. Split on that revealed seam, not on line count alone. A file that has grown large is _evidence_ a seam has formed, so treat its size as a prompt to re-check for one. Two splits are forced: extract Messages to `message.ts` when Commands need the constructors (this breaks the cycle between `command.ts` and `main.ts`), and colocate Commands with the update that returns them. Exemplars: counter and stopwatch are a single `main.ts`; kanban splits `domain` / `command` / `message` / `model`; typing-game splits views by page.

The definitions (Model, Messages, init, update, view, Commands) never call `Runtime.run` or `Runtime.hydrate`, so tests and server entries can import them without booting a browser runtime. Keep both calls out of `main.ts`.

Use uppercase section headers (`// MODEL`, `// MESSAGE`, `// INIT`, `// UPDATE`, `// COMMAND`, `// VIEW`) for wayfinding.

### Testing

Test update functions with `foldkit/test`. Since update is pure, tests run without a runtime, DOM, or side effects. Use `story` for update-level tests (send Messages, assert on Model and Commands) and `scene` for feature-level testing through the view with accessible locators.

Import the steps as named imports from `foldkit/story` or `foldkit/scene`: `import { Command, given, message, model, story } from 'foldkit/story'`. A test file needs only one of the two modules. If a single file ever tests both, import the namespaces instead (`import { Scene, Story } from 'foldkit'`) so `Story.given` and `Scene.given` stay distinguishable.

Name each test file for its test style, beside the code under test: `story.test.ts` for the Story tests (which drive `update`) and `scene.test.ts` for the Scene tests (which drive the rendered view). The name describes how the test works, not a source file, so it stays correct whether `update` and `view` live in `main.ts` or in their own files. A test file lives in the folder that holds the code it drives, so in a multi-page app most of them sit in a page folder rather than at the root. When one folder holds more than one test of a kind (sibling pages, component variants), prefix with the subject: `login.story.test.ts`.

Scene runs at any level, since a page's own `update`/`view` pair drops into `scene` unmodified. Put a `scene.test.ts` in the page folder for behavior that page owns, which covers view states awkward to reach through the root Model, and keep a root-level `scene.test.ts` for flows that cross pages, which covers how the parent folds an OutMessage, a Command the parent lifts, a route change, and view inputs the parent computes. Study the `story.test.ts` and `scene.test.ts` files in upstream `examples/`. `examples/auth` is the multi-page shape: a root `src/scene.test.ts` for the cross-page login flow alongside `src/page/loggedOut/page/login.scene.test.ts` and `login.story.test.ts` driving that page's own pair.

## Code Style

- Encode state in discriminated unions, not booleans or nullable fields. `Idle | Loading | Error | Ok`, not `isLoading: boolean`. Make impossible states unrepresentable.
- Use `Option` for absence in the Model and domain values instead of `null` or `undefined`. Foldkit return records are the exception: omit `commands` and `outMessage` when absent. A partial `toParentOutMessage` mapper returns `undefined` for each child variant that stops at this Submodel. Prefix Option-typed values with `maybe*`. Match with `Option.match`; don't unwrap with `Option.map(...)` + `Option.getOrElse(...)` when you can just match.
- Use Effect modules over native methods in `pipe` chains (`Array.map`, `String.startsWith`, `Array.findFirst`). Native methods are fine when calling directly on a named variable.
- Never cast Schema values with `as Type`. Use the callable constructor: `Message.SucceededLogin({ sessionId })`, not `{ _tag: 'SucceededLogin', sessionId } as Message`.
- Always `Array.isArrayEmpty` / `Array.isArrayNonEmpty` (not `.length === 0` / `.length > 0`). Use `Array.match` when handling both empty and non-empty cases.
- Never use `for` loops or `let` for iteration. Reach for `Array.map`, `Array.filterMap`, `Array.makeBy`, `Array.reduce`.
- Never use `T[]`. Always `Array<T>` or `ReadonlyArray<T>`.
- Use `Message.match` for exhaustive Message matching. Use Effect `Match` for other tagged unions, partial matching, fallbacks, and one handler shared across multiple tags. Never use `switch`.
- Always use braces for control flow: `if (foo) { return true }`.
- Don't add inline comments to explain code. Use better names instead. Reserve `// NOTE:` for behavior that would mislead a careful reader.

## Message Layout

Declare the whole Message union with `defineMessageUnion()`, then put `type Message = typeof Message.Type` on the next line:

```ts
const Message = defineMessageUnion({
  ClickedSubmit: {},
  UpdatedEmail: { value: Schema.String },
});
type Message = typeof Message.Type;
```

Keep the `defineMessageUnion()` declaration and `type Message` alias adjacent. Construct values through the namespace (`Message.ClickedSubmit()`) and handle the union with `Message.match`. Never destructure constructors from `Message` or `OutMessage`; the owning namespace stays visible at every call site.

Keep each case's payload object on one line when it fits. Let Oxfmt wrap payloads that need more space, so the declaration remains easy to scan as one variant per line.

Messages are verb-first past-tense. Common prefixes: `Clicked*`, `Updated*` (input changes and external state updates), `Submitted*`, `Pressed*`, `Selected*`, `Succeeded*` / `Failed*` (paired async results), `Completed*` (every other Command result), `Got*` (child OutMessage in the Submodel pattern).

## Debugging

This project ships with `@foldkit/devtools-mcp` pre-wired. When the dev server is running and the app is open in a browser, `foldkit_*` MCP tools let you inspect Model, Message history, and time-travel. Reach for them before adding `console.log` whenever the question is about state or Message flow.

Treat those tools as privileged access to the application. They can return Models, Message payloads, and Command and Mount arguments to the agent. Keep credentials and private data out of browser state. Use Effect `Redacted` for sensitive values the browser must temporarily hold, and set `devToolsMcpPort: false` in the Foldkit Vite plugin options when an agent should not inspect the running application.

## Going Deeper

For Submodels and OutMessage, Subscriptions, Mount / ManagedResource / CustomElement, field validation, routing, accessibility, and the full convention set, read upstream Foldkit code at the installed release tag. The `examples/` directory and the production apps (`packages/typing-game/`, `packages/website/`) are the highest-fidelity references for any specific pattern.

<!-- END upstream Foldkit conventions -->
