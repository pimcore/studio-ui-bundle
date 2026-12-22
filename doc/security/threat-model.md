# Pimcore Studio UI threat model

## Scope and evidence

Studio combines a privileged browser application, a Symfony bundle and a
plugin SDK. An editor can display content created by someone with fewer
privileges. A change to how that content is rendered, identified or saved can
therefore affect another user's session, private data or published work.

This model covers the Studio UI Bundle on `2026.4`. Resolve source paths from
the repository root. **Evidence** describes code or tests available here.
**Review checks** describe what a change must preserve or establish. A cited
test documents intent. Record separately which tests ran. Recheck paths and
defaults when using this model on another release.

Core, Studio Backend, the Mercure hub, installed plugins, the identity
provider and the deployment proxy have their own configurations and release
cycles. Verify their contracts where accessible. Identify the exact external
assumption when evidence ends at this repository.

## Actors, assets and trust boundaries

| Actor or input | Authority and assets at risk |
| --- | --- |
| Anonymous visitor, external site or shared link | Login state, OAuth decisions, navigation and actions in an existing session |
| Editor, translator or uploader with limited access | Another editor's session, restricted elements, drafts, versions, files and publication rights |
| Administrator or plugin developer | Service bindings, widgets, dynamic types, credentials, connected tools and remote code running with Studio privileges |
| A previous user of the same browser, stale tab or delayed job | Cached results, unsaved edits, notifications and downloads belonging to a different context |
| Build or deployment operator | Packages, SDK declarations, entry points and archives distributed to every Studio user |

### Data flow

```mermaid
flowchart LR
    Link[External links and files] --> UI[Studio React application]
    Shell[Symfony and Twig] -->|Configuration and scripts| UI
    Build[Build archive and plugin remotes] -->|Executable code| UI
    Core[Pimcore Core] -->|Editmode HTML and definitions| Frame[Document iframe]
    Frame <-->|Editable keys and values| UI
    UI <-->|Session and API requests| Backend[Studio Backend]
    Backend -->|Authorisation cookie| UI
    Hub[Mercure hub] -->|Events| UI
    UI <-->|Drafts and preferences| State[Browser state and storage]
    UI -->|Preview and comparison requests| Shell
```

Treat installed executable plugins as privileged code. Their configuration,
remote data, rendered labels and user input still require validation. A frame
with same-origin access can share browser authority with its parent. Determine
the actual origin, sandbox and accessible APIs for the route being changed.

## Review workflow

1. Select the affected flows below. Compare the base and head. Identify the
   least privileged actor who can supply the value, the user who acts on it,
   and what the browser or server ultimately displays, sends or persists.
2. Trace the value through transformations and alternate routes. Check the
   final DOM, destination, request body, stored key or delivered file. Locate
   the authoritative permission check for the specific action and resource.
3. Check success, rejection and recovery. Vary user, locale, element, tab,
   timing or dependency version where the result depends on them. Use
   synthetic data and controlled fixtures for regression checks.
4. Report a concrete regression with the changed line, prerequisite, impact
   and smallest useful test. Prioritise unauthorised actions, disclosure,
   script execution and irreversible data loss. For a verification gap,
   identify the missing evidence and who or what can establish it. Follow
   the security reporting policy in `SECURITY.md` for sensitive details.

## Controls and regression checks

### Session, permissions and consent

**Evidence.** `assets/js/src/core/modules/auth/hooks/use-is-authenticated.ts`
falls back to current-user information when the session status endpoint
returns 404. The session-end check in
`assets/js/src/core/modules/auth/util/session-end.ts` confirms loss with a
401 and shares a pending check. The OAuth consent subscriber sets framing
and referrer restrictions independently of the general Studio CSP.

**Review checks.** Keep partial login, pending second factor, authenticated
and expired states distinct. Confirm that network errors and denied operations
cannot silently accept a challenge or discard drafts. Trace route guards,
menu permissions and direct actions to server-side authorisation. Check
session-bound mutations against the deployment's CSRF controls. Review
consent scopes, client identity, redirect destination and cancellation.
When tool selections change, check the resulting grants and revocations.

**Regression checks.** Compare current and older backend responses. Exercise
two simultaneous failures and a user switch. Verify consent headers with
general CSP enabled and disabled. See
`assets/js/src/core/modules/auth/hooks/use-is-authenticated.test.ts`,
`assets/js/src/core/modules/auth/util/session-end.test.ts`,
`assets/js/src/core/modules/mcp-servers/utils.test.ts` and
`tests/Unit/EventSubscriber/Security/OAuthConsentSecurityHeadersSubscriberTest.php`.

### Rendered content, links and browser messages

**Evidence.** `assets/js/src/core/components/sanitize-html/sanitize-html.tsx`
uses DOMPurify with optional caller configuration. Twig places JSON in a
data attribute in `templates/default/index.html.twig`. The deep-link registry
hands query parameters to registered handlers. The image editor posts a
save notification to its parent, where a preview listener refreshes the image.

**Review checks.** Follow editable text, rich HTML, SVG, translations, error
messages, filenames and plugin output to the final context. Prefer React
text rendering. Inspect sanitiser settings and subsequent DOM changes when
markup is required. Check URL schemes, origins and destinations separately
from HTML escaping. When a change sanitises a user-controlled URL
before it becomes a link target, enumerate every sink that renders or
opens the same value — href assignments and each window.open across
previews, open and link actions, external images, relation inputs and
document fallbacks — and confirm the shared sanitiser gates all of
them, not only the one in the diff. Preserve Twig encoding for the
actual attribute or script context. Keep credentials and sensitive
content out of links and logs.

For frame messages, verify the expected origin, sending window, message
shape and active editor before granting an effect. Use a specific destination
origin when sending sensitive data. Check listener removal after navigation.
For deep links, check that the selected handler validates its parameters and
that opening a link cannot silently approve a sensitive operation.

**Regression checks.** Assert literal display of special characters alongside
permitted rich content. Verify that unrelated windows and malformed messages
cannot change the active document. Check real browser behaviour when frame
or navigation policies matter. Follow both ends in
`templates/backend/image-editor/editor.html.twig` and
`assets/js/src/core/modules/asset/editor/types/image/tab-manager/tabs/preview/preview-view.tsx`.
See `assets/js/src/core/modules/app/deep-link-registry/deep-link-registry.test.ts`.

### Document editmode and saved data

**Evidence.** The block template processor rewrites HTML and editable
definitions. The iframe API tracks values, inheritance and dynamic
registrations. Its `getValues(true)` applies type-specific transformations
and has a fallback when a transformation throws.

**Review checks.** Maintain the mapping between the Core-rendered name,
DOM attributes, registered editable, outgoing payload and reloaded value.
Check that adding, moving or deleting an entry cannot change a sibling,
an inherited value or unrelated visible text. Check the consequences of
fallback values during a save. Verify that delayed autosaves and failed
publishes leave newer edits recoverable.

**Regression checks.** Exercise empty, populated and nested blocks with
realistic Core markup. Compare the key in the outgoing request to the key
on the next render. Check two consecutive additions and a failed save.
Record the Core and Studio versions used. Start with
`assets/js/src/core/modules/element/dynamic-types/definitions/document/editable/components/block-editable/utils/template-processor.ts`,
`assets/js/src/core/app/public-api/document-editor-iframe/editable-data/editable-data.test.ts`
and `assets/js/src/core/modules/document/actions/save/use-save.test.ts`.

### API, caches and browser storage

**Evidence.** `assets/js/src/core/app/api/pimcore/index.ts` substitutes the
configured API prefix for matching paths. RTK Query slices derive from
`assets/build/api/openapi-config.ts`. Studio also uses browser storage,
including the helpers in `assets/js/src/core/utils/local-storage.ts`.

**Review checks.** Trace prefix changes, custom endpoints and redirects to
the actual recipient of credentials and data. Validate runtime payloads at
the point of use. Check cache keys, tag invalidation and optimistic updates
against the active user, resource, language and filters. Check stale results
after logout, permission changes and account switches. Minimise persisted
data and treat restored values as untrusted. Keep secrets out of telemetry,
Redux diagnostics and persistent preferences.

**Regression checks.** Switch users in one browser, change the selected
element before a response arrives, reject a mutation and restore older or
malformed preferences. Verify both visible state and subsequent requests.
See `assets/js/src/core/modules/asset/editor/types/folder/tab-manager/tabs/preview/hooks/use-folder-preview-image-size.test.ts`.

### Mercure, background jobs and downloads

**Evidence.** `assets/js/src/core/modules/app/mercure/mercure-authorization.ts`
manages cookie renewal and protocol selection. The background processor
stores resume state in session storage. Private delivery depends on the
backend's topic grants and the hub's connection-time authorisation.

**Review checks.** Bind subscriptions and job results to the active user
and job. Check reconnect after expiry, suspended tabs, duplicate or reordered
events, old protocol responses and teardown on logout. A successful stream
connection alone cannot establish that private updates arrive. Verify the
download destination and server-side access decision when a result is opened.

**Regression checks.** Simulate expiry, renewal failure, retry and replay.
Expect one terminal transition for the intended job. Check the request after
the user loses access. See
`assets/js/src/core/modules/app/mercure/mercure-authorization.test.ts`,
`assets/js/src/core/modules/app/mercure/mercure-subscription-url.test.ts` and
`assets/js/src/core/modules/background-processor/process/abstract-mercure-process.test.ts`.

### Uploads, imports and version previews

**Evidence.** Studio has multiple upload entry points and conflict handling.
`src/Document/DocumentVersionComparisonService.php` renders versions into
temporary files. `src/Controller/Backend/DocumentVersionsController.php`
checks an identifier against a filename pattern before serving a file.

**Review checks.** Verify destination, identity, overwrite choice and
permissions through retries and batch failures. Server-side checks own file
acceptance, size and resource limits. For previews, check access to both
versions and the derived output, the host used for rendering, isolation of
active content, file lifetime and cleanup on failure. Filename validation
alone cannot prove entitlement to a comparison.

**Regression checks.** Cover cancellation, duplicate filenames, a changed
target during upload, unsupported content, missing versions and denied access.
Check cleanup after partial rendering. See
`assets/js/src/core/components/modal-upload/hooks/use-upload-conflict-handler.test.ts`
and `tests/Unit/Controller/Backend/DocumentVersionsControllerTest.php`.

### Plugins, CSP and the release pipeline

**Evidence.** `src/EventSubscriber/Csp/CspHeaderSubscriber.php` applies
policy to matching main requests subject to configuration and exclusions.
`src/Security/Csp/ContentSecurityPolicyHandler.php` shares a nonce within
the main request. Build subscribers add origins. The frontend workflow
packages Studio assets, and `src/Build/BuildArchiveExtractor.php` selects
and installs a build using a marker, lock and temporary directory.

**Review checks.** Trace every new script origin through configuration,
entry-point metadata and plugin registration. Separate development servers
from production trust. Origin syntax validation cannot establish ownership.
Check frame and script policies on the delivered response, especially under
custom prefixes, decorated services, caches and long-running workers.

Review lockfile, build script, workflow permission and remote-entry changes
for who can supply executable code or access publishing credentials. Verify
archive provenance separately from its filename. Check extraction boundaries,
concurrent installation, rollback and whether the SDK and app refer to the
same deployment. Recheck any external reusable workflow before relying on it.

**Regression checks.** Compare two successive responses and their nonces,
including an excluded path. Test missing or stale builds and an interrupted
refresh. See the frontend workflow (`.github/workflows/studio-frontend-build.yaml`),
`tests/Unit/EventSubscriber/Csp/CspHeaderSubscriberTest.php`,
`tests/Unit/Security/Csp/ContentSecurityPolicyHandlerTest.php`,
`tests/Unit/Webpack/EntryPointCatalogTest.php` and
`tests/Unit/Build/BuildArchiveExtractorTest.php`.
