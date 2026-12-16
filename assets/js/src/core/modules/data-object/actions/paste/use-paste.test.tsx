/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { renderHook } from '@testing-library/react'
import { type TreeNodeProps } from '@Pimcore/components/element-tree/node/tree-node'
import { usePaste } from './use-paste'

const mockDispatch = jest.fn()
jest.mock('@sdk/app', () => ({ useAppDispatch: () => mockDispatch }))

jest.mock('@Pimcore/components/element-tree/element-tree-slice', () => ({
  setNodeFetching: (payload: unknown) => ({ type: 'setNodeFetching', payload })
}))

const mockPaste = jest.fn(async () => {})
jest.mock('@Pimcore/modules/element/actions/copy-paste/use-copy-paste', () => ({
  useCopyPaste: () => ({ paste: mockPaste })
}))
jest.mock('@Pimcore/components/element-tree/provider/tree-id-provider/use-tree-id', () => ({
  useTreeId: () => ({ treeId: 'tree-1' })
}))

const mockReplaceContent = jest.fn()
jest.mock('../../data-object-api-slice.gen', () => ({
  useDataObjectReplaceContentMutation: () => [mockReplaceContent]
}))

let mockStoredNode: { id: number | string, type: string } | undefined
jest.mock('@Pimcore/modules/element/actions/copy-paste/tree-copy-paste-context', () => ({
  useTreeCopyPasteContext: () => ({ getStoredNode: () => mockStoredNode })
}))

let mockPasteHidden: boolean
let mockHiddenForClass: boolean
jest.mock('@Pimcore/modules/element/actions/copy-paste/use-paste-visibility', () => ({
  usePasteVisibility: () => ({ isPasteHidden: () => mockPasteHidden })
}))
jest.mock('../../tree/hooks/use-tree-class-restriction', () => ({
  useTreeClassRestriction: () => ({ isPasteHiddenForClass: () => mockHiddenForClass })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  },
  GeneralError: class GeneralError extends Error {}
}))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))

interface MenuItem { key: string, hidden: boolean, onClick: () => Promise<void> }

const node = (overrides: Partial<TreeNodeProps> = {}): TreeNodeProps => {
  const treeNode: Partial<TreeNodeProps> = { id: '12', type: 'object', isLocked: false, ...overrides }
  return treeNode as TreeNodeProps
}

const paste = (): ReturnType<typeof usePaste> => renderHook(() => usePaste()).result.current
const item = (menuItem: unknown): MenuItem => menuItem as MenuItem

describe('usePaste (data objects)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockStoredNode = { id: '7', type: 'object' }
    mockPasteHidden = false
    mockHiddenForClass = false
    mockReplaceContent.mockResolvedValue({ data: {} })
  })

  describe('paste as child', () => {
    it.each([
      ['pasteAsChildTreeContextMenuItem', 'pasteAsChild', { recursive: false, updateReferences: false }],
      ['pasteAsChildRecursiveTreeContextMenuItem', 'pasteAsChildRecursive', { recursive: true, updateReferences: false }],
      ['pasteRecursiveUpdatingReferencesTreeContextMenuItem', 'pasteRecursiveUpdatingReferences', { recursive: true, updateReferences: true }]
    ] as const)('%s pastes the stored node into the target with %j', async (factory, key, options) => {
      const menuItem = item(paste()[factory](node()))

      expect(menuItem.key).toBe(key)
      await menuItem.onClick()

      expect(mockPaste).toHaveBeenCalledWith(12, options, mockStoredNode)
    })

    it.each([
      ['paste is not possible here', true, false],
      ['the tree hides the stored class', false, true]
    ])('is hidden when %s', (_label, pasteHidden, hiddenForClass) => {
      mockPasteHidden = pasteHidden
      mockHiddenForClass = hiddenForClass

      expect(item(paste().pasteAsChildTreeContextMenuItem(node())).hidden).toBe(true)
    })
  })

  describe('paste only contents', () => {
    it('replaces the target content with the stored node and shows the node as fetching meanwhile', async () => {
      await item(paste().pasteOnlyContentsTreeContextMenuItem(node())).onClick()

      expect(mockReplaceContent).toHaveBeenCalledWith({ sourceId: 7, targetId: 12 })
      expect(mockDispatch.mock.calls.map(([action]) => action)).toEqual([
        { type: 'setNodeFetching', payload: { treeId: 'tree-1', nodeId: '12', isFetching: true } },
        { type: 'setNodeFetching', payload: { treeId: 'tree-1', nodeId: '12', isFetching: false } }
      ])
    })

    it('reports a failed replace and still ends the fetching state', async () => {
      mockReplaceContent.mockResolvedValue({ error: { status: 403 } })

      await item(paste().pasteOnlyContentsTreeContextMenuItem(node())).onClick()

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: { status: 403 } }))
      expect(mockDispatch).toHaveBeenLastCalledWith({ type: 'setNodeFetching', payload: { treeId: 'tree-1', nodeId: '12', isFetching: false } })
    })

    // A rejected request skips the dispatch that ends the fetching state.
    it('reports a thrown error but leaves the node fetching', async () => {
      mockReplaceContent.mockRejectedValue(new Error('network down'))

      await item(paste().pasteOnlyContentsTreeContextMenuItem(node())).onClick()

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ message: 'network down' }))
      expect(mockDispatch).toHaveBeenCalledTimes(1)
      expect(mockDispatch).toHaveBeenLastCalledWith(expect.objectContaining({ payload: expect.objectContaining({ isFetching: true }) }))
    })

    it('is offered for a target of the stored node type', () => {
      expect(item(paste().pasteOnlyContentsTreeContextMenuItem(node())).hidden).toBe(false)
    })

    it.each([
      ['a folder target', node({ type: 'folder' }), { id: 7, type: 'folder' }],
      ['a locked target', node({ isLocked: true }), { id: 7, type: 'object' }],
      ['a target of another type', node({ type: 'variant' }), { id: 7, type: 'object' }],
      ['nothing stored', node(), undefined]
    ])('is hidden for %s', (_label, target, stored) => {
      mockStoredNode = stored

      expect(item(paste().pasteOnlyContentsTreeContextMenuItem(target)).hidden).toBe(true)
    })

    it('is hidden whenever pasting is hidden', () => {
      mockPasteHidden = true

      expect(item(paste().pasteOnlyContentsTreeContextMenuItem(node())).hidden).toBe(true)
    })
  })

  describe('the paste menu', () => {
    it('is shown while any paste option is', () => {
      expect(paste().isPasteMenuHidden(node({ type: 'folder' }))).toBe(false)
    })

    it('is hidden once every option is', () => {
      mockPasteHidden = true

      expect(paste().isPasteMenuHidden(node())).toBe(true)
    })
  })
})
