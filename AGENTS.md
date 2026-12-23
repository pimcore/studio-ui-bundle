# Pimcore Studio UI Bundle

## Review guidelines

Review the change as a Studio user and as an integrator building on the SDK.
Follow the affected path across React, TypeScript, plugins, Symfony, Twig and
the API. Apply the checks relevant to the diff. The PR describes intent.
Verify behaviour against the target branch, callers, tests and configuration.

### Findings

- When the PR description explicitly closes an issue, compare the issue’s
  requested outcome with the diff. Report a verified mismatch once in the
  review summary. Leave ordinary mentions and inaccessible issues unscored.
- Lead with regressions introduced by the change. Anchor each finding to
  the smallest relevant changed range. Give the actor, input or sequence,
  expected and actual result, impact and a concrete correction. Check the
  surrounding code before inferring a missing guard from a collapsed diff.
- Reserve P0/P1 for concrete, consequential failures. Consider reachability,
  affected users, data loss, security, recovery and compatibility. A missed
  preference alone cannot justify a high priority. Leave formatting, import
  order and routine lint diagnostics to CI.
- Distinguish confirmed defects from material verification gaps. In the
  summary identify the dependency, the affected behaviour and the check
  still needed, even if there are no actionable defects. Distinguish tests
  inspected, author-reported results and checks you ran.
- Respect established extension points and local conventions. Avoid repeating
  an intentional, documented decision. Check whether the implementation,
  release policy and migration instructions actually support it.
- For a port, compare the merged source with the patch and verify the target
  branch, conflict resolution and behaviour. Report differences in supported
  APIs, dependencies, defaults, build output or documentation that make even
  an identical patch incorrect here. Route shared defects to the original
  change and identify any outstanding risk for this release.

### Review summary

- Include a concise "What changed in this PR" section in the review
  summary, even when no actionable findings are identified.
- Derive the summary from the actual diff rather than repeating the
  PR description. Explain the purpose, the main behavioural changes
  and the affected components.
- Highlight changes to public APIs, compatibility, security guarantees,
  persisted data and external dependencies where relevant.
- Include a compact table of changed files and their purpose. Group
  related files, generated files and translations where appropriate.
- Keep the change summary separate from review findings and
  verification gaps. Use a collapsible Markdown section where supported.

### Behaviour and compatibility

- When a write restriction changes, trace update and patch through each
  affected nested adapter. For replacement objects, check what happens to
  existing protected values when submitted unchanged, changed or omitted.
  Verify that editable siblings still save. Require preservation only where
  the operation retains the same item and the contract requires it.
- When public documentation names a key supplied through a constant, resolve
  its value in the supported dependency versions and check when it is
  populated. If multiple sources write the same key, trace which value reaches
  the consumer when both are set and when one is absent. Report a mismatch
  only for a verified execution path.
- Trace the user action through the owning component, hook, service or
  registry to the request, stored value and next read. Check alternate entry
  points such as tree, grid, context menu, keyboard, drop zone and deep link.
  Correct shared behaviour where it is owned. Account for plugin overrides.
- When correctness depends on another repository, look for a counterpart PR
  or commit link and the shared contract. A branch name alone is ambiguous.
  Inspect the relevant producer or consumer when accessible. Check mixed
  versions and deployment order. Name the conclusion that still depends on
  external verification. A missing link alone is a coordination gap.
- Treat documented SDK exports, component props, hooks, service IDs, dynamic
  type keys, registry ordering, event payloads, persisted widget configs and
  iframe APIs as contracts. Check existing plugins and previously saved
  layouts. A changed default, narrowed runtime check, different callback
  timing or altered return shape can break consumers with no type error.
- Verify public imports through `assets/js/src/sdk/`, package exports, emitted
  declarations and the federated runtime. Check shared React, store and
  container identity across host and plugin. An internal alias resolving in
  Jest alone does not establish that an installed plugin can load the export.
- When changing the implementation behind a public service, interface or
  extension point, check whether existing consumers outside the repository
  retain the behavioural and security guarantees of the previous
  implementation, such as validation, sanitization or read-only restrictions
  it enforced. Migrating all in-repository callers does not establish
  compatibility for external consumers. Distinguish demonstrated regressions
  from risks that depend on external usage.
- For a break, identify the affected consumer and migration. Check the
  release branch and milestone, applicable BC-BREAK label, deprecation or
  compatibility path, and the relevant section of [Upgrade Information](doc/06_Upgrade.md).
  For urgent security changes, verify that the migration preserves the fix.
  Check linked [SDK guidance](doc/01_Architecture_Overview/01_SDK_Overview/README.md)
  and examples for discoverability and accuracy.
- Where a change introduces or modifies locking, transactions or concurrency
  control, compare the order in which every affected read and write path
  acquires locks. Trace at least two concurrent operations against the same
  resource. Check for deadlocks, lost updates, stale reads and assumptions
  about transaction isolation.
- Where an operation modifies shared state, a runtime cache or a registry
  before it completes, trace what remains observable if it fails partway
  through. Check that exceptions, timeouts, cancellation and retries restore
  the previous valid state or remove incomplete entries.
- Verify recovery instructions against the actual behaviour of the public
  API, including caching, transaction isolation and retry semantics. A
  documented recovery path must obtain the fresh state it depends on and
  allow the caller to complete the operation successfully.
- Where a count, quota or item limit gates an action, check behaviour
  below, at and above the limit, including existing data after a limit
  reduction. A strict equality guard (`=== max`) can re-enable additions
  once the count exceeds the maximum. Expect `>=` or equivalent logic
  for active limits. Preserve unlimited settings and the ability to
  reduce excess values. Compare with previous behaviour before calling
  it a regression.
- When a PR updates a documented value repeated across the repository,
  such as a maintenance branch or supported-version list, check all
  active references, including `CONTRIBUTING.md` and the PR template.
  Flag each stale reference by file and line when it gives contradictory
  instructions for the same action. Exclude historical examples and
  rules specific to other branches or versions.

### React, TypeScript and Studio state

- When cached state controls a destructive action, check whether the
  underlying value can change before the next refresh. Exercise the action
  immediately after such a change. Flag stale decisions only when a supported
  state source can bypass the refresh and the action lacks a final check.
- Preserve hook order and effect dependencies. Trace subscriptions, timers,
  object URLs and pending requests across remount, tab reuse, cancellation
  and unmount. Test an older response arriving after a selection change.
  Stable keys must preserve the identity of reordered or nested entries.
- Keep unsaved edits separate from fetched state. Check save, autosave,
  publish, discard and navigation with dirty forms, rejected writes and
  concurrent edits. A late save must only clear the changes it persisted.
  Check locale, inheritance, variants and read-only fields where relevant.
- Narrow external data at runtime. Preserve differences between omitted,
  null, empty, zero and false values through validation and serialization.
  A type assertion cannot establish the shape of an older API response.
- Reuse RTK Query endpoints and the configured API prefix. Check query
  identity, tags, optimistic updates, rollback and refetch across views.
  Account for pagination, filters, language and permission changes. Handle
  loading, empty, denied and failed states. Follow the existing `trackError`
  flow and preserve recoverable input.
- For OpenAPI changes, compare requests and responses with Studio Backend.
  Inspect `assets/build/api/openapi-config.ts`, generated slices and handwritten
  enhancements. Fix the source contract or generator configuration and
  regenerate affected output. Avoid edits that disappear on regeneration.
- Check module registration in `assets/js/src/core/bootstrap.ts`, Inversify
  bindings and dynamic type resolution where relevant. Check registration
  order, duplicate handlers, missing plugins and the document iframe runtime.
- Use existing Studio components and translation patterns. Add English keys
  in `translations/studio.en.yaml`. Check interpolation, accessible names,
  keyboard operation, focus restoration and disabled states. Include stories
  for shared UI components. For large grids and trees, demonstrate the extra
  requests or renders before reporting a performance regression.
- When a change introduces or modifies user-facing translations, check
  each affected locale against its own linguistic conventions and existing
  terminology, including capitalization, grammar, pluralization and
  interpolation. Do not assume that conventions from the source language
  apply to every locale. Treat demonstrable language errors as user-facing
  defects. Group equivalent findings across locales into a single comment
  where practical.

### Security and server integration

- Consult the [Studio UI threat model](doc/security/threat-model.md) for
  security-sensitive changes. Identify who controls the input, whose session
  acts on it, the effective authority check and the final side effect.
- Verify Symfony routes, controllers, Twig encoding, response headers and
  request-scoped state when a feature crosses the PHP shell. Follow the
  existing typed service boundaries and preserve intentional extension
  points. Check exception handling, cleanup and repeated requests.
- Review changes to build inputs, remote entries and release workflows as
  changes to code executed in privileged browsers. Check the deployable
  application and SDK together when changing packaging or shared dependencies.

### Regression tests

- Identify the smallest test that fails before the fix and passes afterwards.
  Check that its fixture reaches the affected path, the suite discovers it
  and mocks leave the behaviour under review intact.
- When a changed value crosses a repository, process, serialization or
  storage boundary, assert the form the consumer receives. Exercise the
  transformation that can fail. For example, use realistic Core block markup
  and editable definitions, assert the resulting DOM names and outgoing save
  keys, then verify the value survives reload where integration is available.
  Checking the numeric index alone misses a name mismatch.
- Use colocated Jest tests for transformations and Testing Library for
  interactions. Assert visible results and effects on state or requests.
  Cover relevant failure and recovery paths, including denied actions.
  Use a real browser for origin enforcement, CSP, frame navigation, layout
  or native drag and drop when jsdom cannot establish the result.
- For PHP changes, use the relevant Codeception tests under `tests/Unit/`.
  For cross-repository changes, pin representative payloads locally and
  record the versions and outcome of any joint verification.
- Where correctness depends on concurrency, cache state or failure recovery,
  expect regression coverage that exercises the relevant sequence of
  operations. Include warm and cold caches, partial failures, retries and
  competing transactions where applicable. Verify the resulting state and
  what subsequent callers observe.
- When an existing regression test is modified or removed, establish which
  previously supported behaviour it protected. Flag changes that make the
  test pass by avoiding the original scenario unless the underlying
  behaviour is deliberately changed and documented.

## Working in this checkout

Run frontend commands from `assets/` with the Node version in the
[frontend workflow](.github/workflows/studio-frontend-build.yaml) and the
committed npm lockfile. Use `npm ci` for a clean dependency install.

| Purpose | Command |
| --- | --- |
| Focused Jest test | `npx jest --runInBand --runTestsByPath <path-from-assets>` |
| Application and SDK tests | `npm test` (check the count, the script permits zero tests) |
| Same suite with whole-codebase coverage, as CI runs it | `npm run test-coverage` (fails below the `coverageThreshold` in `jest.config.ts`) |
| Static checks | `npm run check-types` and `npm run lint` |
| API client from the prepared schema | `npm run build-api-client` |
| SDK and application build | `npm run build-app` |
| Component examples | `npm run storybook` |

Use the bundler's own tests for packaging changes. The default npm test
script selects `js/src`. For local development start `npm run dev-server-sdk`
first, then `npm run dev-server` in a second terminal. For PHP setup and
`./vendor/bin/codecept run Unit`, see [test instructions](tests/README.md).
Choose checks proportional to the change and state any material omissions.
