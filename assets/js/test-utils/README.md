# How to write a Studio UI test

Jest + React Testing Library, jsdom environment, `@swc/jest` transform. Run a suite with
`npx jest <path>` and the whole thing with `npm run test` (which scopes jest to `./js/src`
— a bare `npx jest` also sweeps build tooling fixtures and fails).

## What is mocked for you

Two mocks are registered globally for every suite (`js/test-utils/global-mocks.ts`,
wired through `setupFilesAfterEnv`):

| Module | Behavior |
|---|---|
| `react-i18next` | `useTranslation().t` echoes the key; `Trans` renders its children; `initReactI18next` is inert |
| `@Pimcore/modules/ant-design/styles/create-styles` | keeps the authoring surface; every style key becomes the class `style-<key>`; `cx` joins, `css`/`keyframes` return `''` |

Do **not** re-declare these in new tests. Assert on translation keys (`t('save')` renders
`save`) and, where needed, on the readable `style-*` class names.

A suite that needs different behavior overrides the default — a per-file `jest.mock()` for
the same module always wins:

```ts
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => `t:${key}` })
}))
```

and `jest.unmock('react-i18next')` restores the real module for one suite.

## The antd ESM barrel block, and how to avoid it

`@sdk/components` (and a few component index files) re-export untranspiled antd /
antd-style ESM; importing them in a test fails with `Unexpected token 'export'`. The
global create-styles mock removes the most common trigger, but when a component under
test still pulls the barrel in:

- mock the **specific import** that drags it in (e.g. the sibling `*.styles.ts` file, or
  the one re-exporting module on the chain) — not the whole world;
- `@test-utils/mocks/sdk-barrel-mock.tsx` stands in for `@sdk/components`, and
  `@test-utils/mocks/studio-component-mocks.tsx` has lightweight stand-ins for common
  Studio components;
- prefer testing the logic path (a hook with `renderHook`, a manager class on a real
  jsdom DOM) over rendering the full component tree when the tree is mostly antd.

## What to mock, what to keep real

Mock only at module boundaries: RTK Query hooks, modals, i18n, routing context,
`window`-crossing APIs. Keep real: the unit under test, pure utilities, managers/services
it owns, and the DOM (jsdom `document.createElement` + `appendChild` gives iframes a live
`contentWindow`, portals work, etc.).

`@sdk/app` stays a **per-file** mock on purpose: its factories are test-specific (a
captured `dispatch`, an injected registry) and some suites need the real module — there is
no useful universal default. Typical shape:

```ts
const mockDispatch = jest.fn()
jest.mock('@sdk/app', () => ({ useAppDispatch: () => mockDispatch }))
```

## Testing a grid cell renderer

`@test-utils/grid-cell` hosts a cell the way `DefaultCell` does:

```tsx
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'

const onUpdateCellData = jest.fn()
const { editModeChanges } = renderGridCell(
  <TextCell { ...buildGridCellProps({ value: 'Hello', onUpdateCellData }) } />,
  { editMode: true }
)

fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })
expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 'Hello' }))
expect(editModeChanges).toHaveBeenLastCalledWith(false)
```

The `EditableCellContext` is live — `useEditMode()` stays real, and a cell that calls
`disableEditMode()` really re-renders in display mode. Edits surface through
`onUpdateCellData`. Two import traps around grid cells: `@Pimcore/components/grid/grid`
pulls antd's table styles (import `useEditMode` from `grid/edit-mode/use-edit-mode`, or mock
`grid` to re-export it), and `@Pimcore/app/i18n` boots the whole redux store (mock it with a
plain `{ t }` when a helper only translates).

## Conventions that keep suites honest

- Test behavior, not implementation: drive the component/hook through its public surface
  and assert on what the user (or caller) observes.
- Name tests after the behavior (`'saves the document before reloading once it has been
  edited'`), not the method.
- Singletons: load a fresh module per test with `jest.isolateModules(Async)` instead of
  sharing state across tests.
- Expected console noise (`console.error` from a tested failure path) gets a scoped
  `jest.spyOn(console, 'error').mockImplementation(() => {})` with `mockRestore()`.
- New characterization tests deserve a mutation sanity check before the PR: seed a bug
  into the production code, confirm exactly the right test fails, revert.
