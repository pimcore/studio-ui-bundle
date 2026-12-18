/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { act, renderHook, waitFor } from '@testing-library/react'
import { useBlockEditable } from './use-block-editable'
import { BlockManager } from '../utils/block-manager'
import { type BlockEditableConfig, type BlockValue } from '../block-editable'

// The tests run the hook against a real BlockManager on a real jsdom DOM, with the real
// template processor. Only the document editor context (iframe state) is stubbed, so key
// assignment, template placeholder replacement, value calculation and limits are the
// production code path.

let editorValues: Record<string, unknown> = {}

// The template processor only needs the width constants from render-editable; importing the real
// module would pull the @sdk/components barrel and with it untranspiled antd ESM into jest.
jest.mock(
  '@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/components/editables-renderer/render-editable',
  () => ({ EDITABLE_DEFAULT_FIELD_WIDTHS: {} })
)

jest.mock('@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/hooks/use-document-editor', () => ({
  useDocumentEditor: () => ({
    initializeData: (data: Record<string, unknown>) => { editorValues = { ...editorValues, ...data } },
    getValues: () => editorValues,
    removeValues: (names: string[]) => {
      editorValues = Object.fromEntries(Object.entries(editorValues).filter(([key]) => !names.includes(key)))
    }
  })
}))

const EDITABLE_NAME = 'myBlock'

const blockEntryHtml = (key: string): string =>
  `<div class="pimcore_block_entry" data-name="${EDITABLE_NAME}" data-key="${key}" key="${key}"></div>`

// A block template as core delivers it: the entry and the editable names carry the
// placeholder index 1000000, which the template processor replaces with the new key.
const templateConfig: BlockEditableConfig = {
  template: {
    html: `<div class="pimcore_block_entry" data-name="${EDITABLE_NAME}" data-key="1000000" key="1000000"></div>`,
    editables: [{
      id: `pimcore_editable_${EDITABLE_NAME}_1000000_headline`,
      name: `${EDITABLE_NAME}:1000000.headline`,
      type: 'input',
      data: null
    }]
  }
}

const buildContainer = (keys: string[]): HTMLDivElement => {
  const container = document.createElement('div')
  container.setAttribute('data-name', EDITABLE_NAME)
  container.setAttribute('data-type', 'block')

  keys.forEach((key) => { container.insertAdjacentHTML('beforeend', blockEntryHtml(key)) })

  document.body.appendChild(container)
  return container
}

const entriesOf = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll(`.pimcore_block_entry[data-name="${EDITABLE_NAME}"]`))

const keysOf = (container: HTMLElement): string[] =>
  entriesOf(container).map((element) => element.dataset.key ?? '')

interface RenderBlockHookOptions {
  keys?: string[]
  config?: BlockEditableConfig
  disabled?: boolean
}

interface RenderBlockHookResult {
  container: HTMLDivElement
  onChange: jest.Mock<undefined, [BlockValue]>
  hook: { current: ReturnType<typeof useBlockEditable> }
}

const renderBlockHook = (options: RenderBlockHookOptions = {}): RenderBlockHookResult => {
  const container = buildContainer(options.keys ?? [])
  const blockManager = new BlockManager(EDITABLE_NAME, { current: container })
  const onChange = jest.fn<undefined, [BlockValue]>()

  const { result } = renderHook(() => useBlockEditable({
    blockManager,
    onChange,
    config: options.config,
    disabled: options.disabled
  }))

  return { container, onChange, hook: result }
}

describe('useBlockEditable', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'scrollTo', { writable: true, value: jest.fn() })
  })

  beforeEach(() => {
    jest.clearAllMocks()
    editorValues = {}
    document.body.innerHTML = ''
  })

  describe('addBlock', () => {
    it('adds the first block from the template and initializes its editable data under the new key', async () => {
      const { container, onChange, hook } = renderBlockHook({ config: templateConfig })

      act(() => { hook.current.addBlock(null) })

      expect(keysOf(container)).toEqual(['1'])
      expect(editorValues['myBlock:1.headline']).toEqual({ type: 'input', data: null })
      expect(hook.current.dynamicEditables).toEqual([expect.objectContaining({ name: 'myBlock:1.headline' })])
      expect(onChange).toHaveBeenCalledWith([1])

      // The new entry is revealed once the dynamic editables are rendered.
      const newEntry = entriesOf(container)[0]
      await waitFor(() => {
        expect(newEntry.getAttribute('data-pending-editables')).toBeNull()
        expect(newEntry.style.display).toBe('')
      })
    })

    it('inserts the new block after the given element with the next free key', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'], config: templateConfig })

      act(() => { hook.current.addBlock(entriesOf(container)[0]) })

      expect(keysOf(container)).toEqual(['1', '3', '2'])
      expect(onChange).toHaveBeenCalledWith([1, 3, 2])
      expect(editorValues['myBlock:3.headline']).toEqual({ type: 'input', data: null })
    })

    it('reveals the new block immediately when the template brings no editables', () => {
      const { container, onChange, hook } = renderBlockHook({
        config: { template: { html: templateConfig.template?.html ?? '', editables: [] } }
      })

      act(() => { hook.current.addBlock(null) })

      const newEntry = entriesOf(container)[0]
      expect(newEntry.getAttribute('data-pending-editables')).toBeNull()
      expect(newEntry.style.display).toBe('')
      expect(onChange).toHaveBeenCalledWith([1])
    })

    it('does nothing without a block template', () => {
      const { container, onChange, hook } = renderBlockHook()

      act(() => { hook.current.addBlock(null) })

      expect(entriesOf(container)).toHaveLength(0)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('refuses to add beyond the configured limit', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'], config: { ...templateConfig, limit: 2 } })

      act(() => { hook.current.addBlock(null) })

      expect(keysOf(container)).toEqual(['1', '2'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('adds a placeholder without touching the DOM in reload mode', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1'], config: { reload: true } })

      act(() => { hook.current.addBlock(null) })

      expect(keysOf(container)).toEqual(['1'])
      expect(onChange).toHaveBeenCalledWith([2, 1])
    })
  })

  describe('removeBlock', () => {
    it('removes the block with its own editable values, but not those of a key sharing the same prefix', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '10'] })
      editorValues = {
        'myBlock:1.headline': 'mine',
        'myBlock:10.headline': 'not mine',
        unrelated: 'keep'
      }

      act(() => { hook.current.removeBlock(entriesOf(container)[0]) })

      expect(keysOf(container)).toEqual(['10'])
      expect(editorValues).toEqual({ 'myBlock:10.headline': 'not mine', unrelated: 'keep' })
      expect(onChange).toHaveBeenCalledWith([10])
    })

    it('removes a pending block from the reported value in reload mode', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'], config: { reload: true } })

      act(() => { hook.current.removeBlock(entriesOf(container)[0]) })

      expect(onChange).toHaveBeenCalledWith([2])
      // The DOM is only refreshed by the reload.
      expect(keysOf(container)).toEqual(['1', '2'])
    })
  })

  describe('moving blocks', () => {
    it('swaps a block with its predecessor on move up', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'] })

      act(() => { hook.current.moveBlockUp(entriesOf(container)[1]) })

      expect(keysOf(container)).toEqual(['2', '1'])
      expect(onChange).toHaveBeenCalledWith([2, 1])
    })

    it('swaps a block with its successor on move down', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'] })

      act(() => { hook.current.moveBlockDown(entriesOf(container)[0]) })

      expect(keysOf(container)).toEqual(['2', '1'])
      expect(onChange).toHaveBeenCalledWith([2, 1])
    })

    it('does not move the first block up or the last block down', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'] })

      act(() => { hook.current.moveBlockUp(entriesOf(container)[0]) })
      act(() => { hook.current.moveBlockDown(entriesOf(container)[1]) })

      expect(keysOf(container)).toEqual(['1', '2'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('moves a block forward and backward by index', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2', '3'] })

      act(() => { hook.current.moveBlock(0, 2) })
      expect(keysOf(container)).toEqual(['2', '3', '1'])
      expect(onChange).toHaveBeenLastCalledWith([2, 3, 1])

      act(() => { hook.current.moveBlock(2, 0) })
      expect(keysOf(container)).toEqual(['1', '2', '3'])
      expect(onChange).toHaveBeenLastCalledWith([1, 2, 3])
    })

    it('ignores a move with an index outside the block', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1'] })

      act(() => { hook.current.moveBlock(0, 5) })
      act(() => { hook.current.moveBlock(-1, 0) })

      expect(keysOf(container)).toEqual(['1'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('reorders the pending element list in reload mode', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2', '3'], config: { reload: true } })

      act(() => { hook.current.moveBlock(0, 2) })

      expect(onChange).toHaveBeenCalledWith([2, 3, 1])
      expect(keysOf(container)).toEqual(['1', '2', '3'])
    })

    it('swaps blocks in the pending element list on move up and down in reload mode', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'], config: { reload: true } })

      act(() => { hook.current.moveBlockDown(entriesOf(container)[0]) })

      expect(onChange).toHaveBeenCalledWith([2, 1])
    })
  })

  describe('disabled editable', () => {
    it('ignores every mutating operation', () => {
      const { container, onChange, hook } = renderBlockHook({ keys: ['1', '2'], config: templateConfig, disabled: true })
      editorValues = { 'myBlock:1.headline': 'keep' }

      act(() => { hook.current.addBlock(null) })
      act(() => { hook.current.removeBlock(entriesOf(container)[0]) })
      act(() => { hook.current.moveBlockDown(entriesOf(container)[0]) })
      act(() => { hook.current.moveBlock(0, 1) })

      expect(keysOf(container)).toEqual(['1', '2'])
      expect(editorValues).toEqual({ 'myBlock:1.headline': 'keep' })
      expect(onChange).not.toHaveBeenCalled()
    })
  })
})
