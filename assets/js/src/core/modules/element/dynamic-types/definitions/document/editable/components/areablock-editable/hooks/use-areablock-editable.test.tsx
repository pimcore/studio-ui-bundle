/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import React from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { DocumentContext } from '@Pimcore/modules/document/document-provider'
import { useAreablockEditable } from './use-areablock-editable'
import { AreablockManager } from '../utils/areablock-manager'
import { type AreablockEditableConfig, type AreablockRenderTrigger, type AreablockValue } from '../areablock-editable'

// The tests run the hook against a real AreablockManager on a real jsdom DOM, with a fake
// render endpoint. Only the document editor context (iframe state), styling, and the studio
// public api are stubbed — everything in between (value calculation, key assignment, limits,
// clipboard via localStorage) is the production code path.

const mockTrackError = jest.fn()
const mockMergeAreablockTypes = jest.fn()

let editorValues: Record<string, unknown> = {}
const mockTriggerSaveAndReload = jest.fn()

jest.mock('@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/hooks/use-document-editor', () => ({
  useDocumentEditor: () => ({
    initializeData: (data: Record<string, unknown>) => { editorValues = { ...editorValues, ...data } },
    getValues: () => editorValues,
    removeValues: (names: string[]) => {
      editorValues = Object.fromEntries(Object.entries(editorValues).filter(([key]) => !names.includes(key)))
    },
    triggerSaveAndReload: mockTriggerSaveAndReload
  })
}))

jest.mock('../areablock-editable.styles', () => ({
  useStyles: () => ({ styles: { areaEntry: 'test-area-entry' } })
}))

jest.mock('@Pimcore/app/public-api/helpers/api-helper', () => ({
  getPimcoreStudioApi: () => ({ document: { mergeAreablockTypes: mockMergeAreablockTypes } })
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => { mockTrackError(error) },
  ApiError: class ApiError extends Error {
    constructor (public readonly apiError: unknown) {
      super('ApiError')
    }
  },
  GeneralError: class GeneralError extends Error {}
}))

const EDITABLE_NAME = 'myArea'

interface EntrySpec {
  key: string
  type: string
  hidden?: boolean
}

const areaEntryHtml = (key: string, type: string): string =>
  `<div class="pimcore_area_entry" data-name="${EDITABLE_NAME}" data-key="${key}" key="${key}" type="${type}"></div>`

const buildContainer = (entries: EntrySpec[]): HTMLDivElement => {
  const container = document.createElement('div')
  container.setAttribute('data-name', EDITABLE_NAME)
  container.setAttribute('data-type', 'areablock')
  container.setAttribute('data-real-name', 'myRealArea')

  entries.forEach((entry) => {
    container.insertAdjacentHTML('beforeend', areaEntryHtml(entry.key, entry.type))
    if (entry.hidden === true) {
      (container.lastElementChild as HTMLElement).setAttribute('data-hidden', 'true')
    }
  })

  document.body.appendChild(container)
  return container
}

const entriesOf = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll(`.pimcore_area_entry[data-name="${EDITABLE_NAME}"]`))

const keysOf = (container: HTMLElement): string[] =>
  entriesOf(container).map((element) => element.dataset.key ?? '')

const valueKeys = (value: AreablockValue): string[] => value.map((entry) => String(entry.key))

interface RenderAreablockHookOptions {
  entries?: EntrySpec[]
  config?: AreablockEditableConfig
  disabled?: boolean
  renderResponse?: unknown
}

interface RenderAreablockHookResult {
  container: HTMLDivElement
  manager: AreablockManager
  onChange: jest.Mock<undefined, [AreablockValue]>
  renderTrigger: jest.Mock
  hook: { current: ReturnType<typeof useAreablockEditable> }
}

const renderAreablockHook = (options: RenderAreablockHookOptions = {}): RenderAreablockHookResult => {
  const container = buildContainer(options.entries ?? [])
  const manager = new AreablockManager(EDITABLE_NAME, { current: container })
  const onChange = jest.fn<undefined, [AreablockValue]>()
  const renderTrigger = jest.fn(async () => options.renderResponse ?? { data: { htmlCode: areaEntryHtml('999', 'rendered') } })

  const wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
    <DocumentContext.Provider value={ { id: 7 } }>{children}</DocumentContext.Provider>
  )

  const { result } = renderHook(() => useAreablockEditable({
    areablockManager: manager,
    onChange,
    config: options.config,
    disabled: options.disabled,
    renderTrigger: renderTrigger as unknown as AreablockRenderTrigger
  }), { wrapper })

  return { container, manager, onChange, renderTrigger, hook: result }
}

describe('useAreablockEditable', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'scrollTo', { writable: true, value: jest.fn() })
  })

  beforeEach(() => {
    jest.clearAllMocks()
    editorValues = {}
    localStorage.clear()
    document.body.innerHTML = ''
  })

  describe('addArea', () => {
    it('requests the first area at index 0 and inserts the rendered markup into the empty container', async () => {
      const { container, onChange, renderTrigger, hook } = renderAreablockHook({
        renderResponse: { data: { htmlCode: areaEntryHtml('1', 'default') } }
      })

      await act(async () => { await hook.current.addArea(null) })

      expect(renderTrigger).toHaveBeenCalledWith({
        id: 7,
        body: expect.objectContaining({
          name: EDITABLE_NAME,
          realName: 'myRealArea',
          index: 0,
          areaBlockData: [{ key: 1, type: 'default', hidden: false }]
        })
      })
      expect(keysOf(container)).toEqual(['1'])
      expect(onChange).toHaveBeenCalledWith([{ key: '1', type: 'default', hidden: false }])
    })

    it('inserts below the clicked area and sends the existing areas around the new one', async () => {
      const { container, onChange, renderTrigger, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }],
        renderResponse: { data: { htmlCode: areaEntryHtml('3', 'default') } }
      })

      await act(async () => { await hook.current.addArea(entriesOf(container)[0], 'default', 'below') })

      expect(renderTrigger).toHaveBeenCalledWith(expect.objectContaining({
        body: expect.objectContaining({
          index: 1,
          areaBlockData: [
            { key: '1', type: 'default', hidden: false },
            { key: 3, type: 'default', hidden: false },
            { key: '2', type: 'default', hidden: false }
          ]
        })
      }))
      expect(keysOf(container)).toEqual(['1', '3', '2'])
      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['1', '3', '2'])
    })

    it('inserts above the clicked area', async () => {
      const { container, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }],
        renderResponse: { data: { htmlCode: areaEntryHtml('3', 'default') } }
      })

      await act(async () => { await hook.current.addArea(entriesOf(container)[1], 'default', 'above') })

      expect(keysOf(container)).toEqual(['1', '3', '2'])
    })

    it('falls back to the first configured type when no type is given', async () => {
      const config: AreablockEditableConfig = { types: [{ name: 'Teaser', type: 'teaser' }, { name: 'Text', type: 'text' }] }
      const { renderTrigger, hook } = renderAreablockHook({ config })

      await act(async () => { await hook.current.addArea(null) })

      expect(renderTrigger).toHaveBeenCalledWith(expect.objectContaining({
        body: expect.objectContaining({
          areaBlockData: [expect.objectContaining({ type: 'teaser' })]
        })
      }))
    })

    it('refuses to add beyond the overall limit', async () => {
      const { onChange, renderTrigger, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }],
        config: { limit: 2 }
      })

      await act(async () => { await hook.current.addArea(null) })

      expect(renderTrigger).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
    })

    it('refuses a type that is not in the allowed list', async () => {
      const { renderTrigger, hook } = renderAreablockHook({ config: { allowed: ['teaser'] } })

      await act(async () => { await hook.current.addArea(null, 'text') })

      expect(renderTrigger).not.toHaveBeenCalled()
    })

    it('counts an in-flight addition against the per-type limit, so a double click adds only one area', async () => {
      let resolveRender: (value: unknown) => void = () => {}
      const pendingRender = new Promise((resolve) => { resolveRender = resolve })
      const { renderTrigger, hook } = renderAreablockHook({ config: { limits: { teaser: 1 }, types: [{ name: 'Teaser', type: 'teaser' }] } })
      renderTrigger.mockImplementation(async () => await pendingRender)

      let firstAdd: Promise<void> = Promise.resolve()
      act(() => { firstAdd = hook.current.addArea(null, 'teaser') })
      await act(async () => { await hook.current.addArea(null, 'teaser') })

      expect(renderTrigger).toHaveBeenCalledTimes(1)

      resolveRender({ data: { htmlCode: areaEntryHtml('1', 'teaser') } })
      await act(async () => { await firstAdd })
    })

    it('releases the per-type reservation once the request finished, so the next add is allowed again', async () => {
      const { container, renderTrigger, hook } = renderAreablockHook({
        config: { limits: { teaser: 2 }, types: [{ name: 'Teaser', type: 'teaser' }] },
        renderResponse: { data: { htmlCode: areaEntryHtml('1', 'teaser') } }
      })

      await act(async () => { await hook.current.addArea(null, 'teaser') })
      renderTrigger.mockResolvedValue({ data: { htmlCode: areaEntryHtml('2', 'teaser') } })
      await act(async () => { await hook.current.addArea(null, 'teaser') })

      expect(renderTrigger).toHaveBeenCalledTimes(2)
      expect(entriesOf(container)).toHaveLength(2)
    })

    it('tracks a failed render request as an api error and leaves the container untouched', async () => {
      const { container, onChange, hook } = renderAreablockHook({
        renderResponse: { error: { status: 500 } }
      })

      await act(async () => { await hook.current.addArea(null) })

      expect(mockTrackError).toHaveBeenCalledTimes(1)
      expect(entriesOf(container)).toHaveLength(0)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('tracks an exception as a general error and still reports the current value', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
      const { onChange, renderTrigger, hook } = renderAreablockHook({ entries: [{ key: '1', type: 'default' }] })
      renderTrigger.mockRejectedValue(new Error('network down'))

      await act(async () => { await hook.current.addArea(null) })

      expect(mockTrackError).toHaveBeenCalledTimes(1)
      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['1'])
      consoleError.mockRestore()
    })

    it('initializes the editable data of the delivered definitions and reveals the new area', async () => {
      const { container, hook } = renderAreablockHook({
        renderResponse: {
          data: {
            htmlCode: areaEntryHtml('1', 'teaser'),
            editableDefinitions: [{ name: 'myArea:1.headline', type: 'input', data: 'Hello' }]
          }
        }
      })

      await act(async () => { await hook.current.addArea(null) })

      expect(editorValues['myArea:1.headline']).toEqual({ type: 'input', data: 'Hello' })
      expect(hook.current.dynamicEditables).toEqual([expect.objectContaining({ name: 'myArea:1.headline' })])

      const newEntry = entriesOf(container)[0]
      await waitFor(() => {
        expect(newEntry.getAttribute('data-pending-editables')).toBeNull()
        expect(newEntry.style.display).toBe('')
      })
    })

    it('adds a placeholder without a render request in reload mode', async () => {
      const { container, onChange, renderTrigger, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }],
        config: { reload: true }
      })

      await act(async () => { await hook.current.addArea(null, 'teaser') })

      expect(renderTrigger).not.toHaveBeenCalled()
      // The DOM only changes with the save-and-reload; the pending area exists in the reported value.
      expect(keysOf(container)).toEqual(['1'])
      expect(onChange).toHaveBeenCalledWith([
        expect.objectContaining({ key: '2', type: 'teaser' }),
        expect.objectContaining({ key: '1', type: 'default' })
      ])
      expect(hook.current.getCurrentElements()).toHaveLength(2)
    })
  })

  describe('removeArea', () => {
    it('removes the area with its own editable values, but not those of a key sharing the same prefix', async () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '10', type: 'default' }]
      })
      editorValues = {
        'myArea:1.headline': 'mine',
        'myArea:10.headline': 'not mine',
        unrelated: 'keep'
      }

      act(() => { hook.current.removeArea(entriesOf(container)[0]) })

      expect(keysOf(container)).toEqual(['10'])
      expect(editorValues).toEqual({ 'myArea:10.headline': 'not mine', unrelated: 'keep' })
      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['10'])
    })

    it('removes a pending area from the reported value in reload mode', async () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }],
        config: { reload: true }
      })

      act(() => { hook.current.removeArea(entriesOf(container)[0]) })

      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['2'])
      expect(hook.current.getCurrentElements()).toHaveLength(1)
    })
  })

  describe('moving areas', () => {
    it('swaps an area with its predecessor on move up and keeps the hidden flag', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default', hidden: true }]
      })

      act(() => { hook.current.moveAreaUp(entriesOf(container)[1]) })

      expect(keysOf(container)).toEqual(['2', '1'])
      expect(onChange).toHaveBeenCalledWith([
        { key: '2', type: 'default', hidden: true },
        { key: '1', type: 'default', hidden: false }
      ])
    })

    it('swaps an area with its successor on move down', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }]
      })

      act(() => { hook.current.moveAreaDown(entriesOf(container)[0]) })

      expect(keysOf(container)).toEqual(['2', '1'])
      expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('does not move the first area up or the last area down', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }]
      })

      act(() => { hook.current.moveAreaUp(entriesOf(container)[0]) })
      act(() => { hook.current.moveAreaDown(entriesOf(container)[1]) })

      expect(keysOf(container)).toEqual(['1', '2'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('moves an area forward to a later index', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }, { key: '3', type: 'default' }]
      })

      act(() => { hook.current.moveArea(0, 2) })

      expect(keysOf(container)).toEqual(['2', '3', '1'])
      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['2', '3', '1'])
    })

    it('moves an area backward to an earlier index', () => {
      const { container, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }, { key: '3', type: 'default' }]
      })

      act(() => { hook.current.moveArea(2, 0) })

      expect(keysOf(container)).toEqual(['3', '1', '2'])
    })

    it('ignores a move with an index outside the block', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }]
      })

      act(() => { hook.current.moveArea(0, 5) })
      act(() => { hook.current.moveArea(-1, 0) })

      expect(keysOf(container)).toEqual(['1'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('reorders the pending element list in reload mode', () => {
      const { onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }, { key: '3', type: 'default' }],
        config: { reload: true }
      })

      act(() => { hook.current.moveArea(0, 2) })

      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['2', '3', '1'])
    })

    it('swaps areas in the pending element list on move up and down in reload mode', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'default' }, { key: '2', type: 'default' }],
        config: { reload: true }
      })

      act(() => { hook.current.moveAreaDown(entriesOf(container)[0]) })
      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['2', '1'])

      // The DOM order is untouched in reload mode, so the element indexes still
      // come from the original order while the pending list is already swapped.
      act(() => { hook.current.moveAreaUp(entriesOf(container)[1]) })
      expect(valueKeys(onChange.mock.calls[1][0])).toEqual(['1', '2'])
    })
  })

  describe('clipboard', () => {
    const teaserConfig: AreablockEditableConfig = { types: [{ name: 'Teaser', type: 'teaser' }] }

    it('pastes a copied area after the target with a fresh key and its copied values', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'teaser' }, { key: '2', type: 'teaser' }],
        config: teaserConfig
      })
      editorValues = { 'myArea:2.headline': 'Copied headline', 'myArea:1.headline': 'Other' }

      act(() => { hook.current.copyArea(entriesOf(container)[1]) })
      act(() => { hook.current.pasteArea(entriesOf(container)[0]) })

      // New key 3 = highest existing key + 1; pasted after entry "1".
      expect(editorValues['myArea:3.headline']).toBe('Copied headline')
      expect(onChange).toHaveBeenCalledWith([
        expect.objectContaining({ key: '1' }),
        expect.objectContaining({ key: '3', type: 'teaser', hidden: false }),
        expect.objectContaining({ key: '2' })
      ])
      expect(mockTriggerSaveAndReload).toHaveBeenCalledTimes(1)
    })

    it('cutting an area fills the clipboard and removes the area, paste restores its values under the new key', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'teaser' }, { key: '2', type: 'teaser' }],
        config: teaserConfig
      })
      editorValues = { 'myArea:1.headline': 'Cut me' }

      act(() => { hook.current.cutArea(entriesOf(container)[0]) })

      expect(keysOf(container)).toEqual(['2'])
      expect(editorValues['myArea:1.headline']).toBeUndefined()

      act(() => { hook.current.pasteArea(null) })

      expect(editorValues['myArea:3.headline']).toBe('Cut me')
      expect(onChange).toHaveBeenLastCalledWith([
        expect.objectContaining({ key: '3', type: 'teaser' }),
        expect.objectContaining({ key: '2' })
      ])
    })

    it('does not paste a type this areablock does not offer', () => {
      const first = renderAreablockHook({ entries: [{ key: '1', type: 'special' }], config: { types: [{ name: 'Special', type: 'special' }] } })
      act(() => { first.hook.current.copyArea(entriesOf(first.container)[0]) })
      document.body.innerHTML = ''

      const second = renderAreablockHook({ config: teaserConfig })
      act(() => { second.hook.current.pasteArea(null) })

      expect(second.onChange).not.toHaveBeenCalled()
      expect(mockTriggerSaveAndReload).not.toHaveBeenCalled()
    })

    it('does not paste beyond the overall limit', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'teaser' }],
        config: { ...teaserConfig, limit: 1 }
      })

      act(() => { hook.current.copyArea(entriesOf(container)[0]) })
      act(() => { hook.current.pasteArea(null) })

      expect(onChange).not.toHaveBeenCalled()
    })

    it('pastes as a pending placeholder without reloading in reload mode', () => {
      const { container, onChange, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'teaser' }, { key: '2', type: 'teaser' }],
        config: { ...teaserConfig, reload: true }
      })
      editorValues = { 'myArea:1.headline': 'Copied headline' }

      act(() => { hook.current.copyArea(entriesOf(container)[0]) })
      act(() => { hook.current.pasteArea(entriesOf(container)[0]) })

      expect(editorValues['myArea:3.headline']).toBe('Copied headline')
      expect(valueKeys(onChange.mock.calls[0][0])).toEqual(['1', '3', '2'])
      // The pending placeholder only becomes real markup with the next save-and-reload,
      // which reload mode leaves to the surrounding editor.
      expect(mockTriggerSaveAndReload).not.toHaveBeenCalled()
      expect(keysOf(container)).toEqual(['1', '2'])
    })

    it('ignores paste while the clipboard is empty', () => {
      const { onChange, hook } = renderAreablockHook({ config: teaserConfig })

      act(() => { hook.current.pasteArea(null) })

      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('disabled editable', () => {
    it('ignores every mutating operation', async () => {
      const { container, onChange, renderTrigger, hook } = renderAreablockHook({
        entries: [{ key: '1', type: 'teaser' }, { key: '2', type: 'teaser' }],
        config: { types: [{ name: 'Teaser', type: 'teaser' }] },
        disabled: true
      })
      editorValues = { 'myArea:1.headline': 'Keep' }

      act(() => { hook.current.copyArea(entriesOf(container)[0]) })

      await act(async () => { await hook.current.addArea(null) })
      act(() => { hook.current.removeArea(entriesOf(container)[0]) })
      act(() => { hook.current.moveAreaDown(entriesOf(container)[0]) })
      act(() => { hook.current.moveArea(0, 1) })
      act(() => { hook.current.pasteArea(null) })
      act(() => { hook.current.cutArea(entriesOf(container)[0]) })

      expect(renderTrigger).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
      expect(keysOf(container)).toEqual(['1', '2'])
      expect(editorValues).toEqual({ 'myArea:1.headline': 'Keep' })
    })
  })
})
