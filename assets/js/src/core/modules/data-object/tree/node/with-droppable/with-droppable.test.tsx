/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines -- one suite for the three drop paths (move into, single sort, set sort) */
import React, { forwardRef } from 'react'
import { render, screen } from '@testing-library/react'
import { type TreeNode, type TreeNodeProps } from '@Pimcore/components/element-tree/node/tree-node'
import { type DragAndDropInfo } from '@Pimcore/components/drag-and-drop/droppable'
import { type HotspotArea } from '@Pimcore/components/drag-and-drop/hotspot-droppable'
import { withDroppable } from './with-droppable'

const mockMoveMultiple = jest.fn(async (_args: unknown) => {})
const mockSortMultiple = jest.fn(async (_args: unknown) => {})
jest.mock('@Pimcore/modules/element/actions/move/use-move-elements', () => ({
  useMoveElements: () => ({ moveMultiple: mockMoveMultiple, sortMultiple: mockSortMultiple })
}))

const mockMoveByIndex = jest.fn(async (_args: unknown) => {})
jest.mock('@Pimcore/modules/element/actions/sorting/use-sorting', () => ({
  useSorting: () => ({ move: mockMoveByIndex })
}))

// Element permissions stay real; the tree's locked-node state lives in the redux store.
jest.mock('@Pimcore/modules/element/tree/node/with-droppable/use-dnd-allowed', () => {
  const { isDndSourceAllowed, isDndTargetAllowed } = jest.requireActual('@Pimcore/modules/element/tree/node/with-droppable/permission-helper')
  return { useDndAllowed: () => ({ isSourceAllowed: isDndSourceAllowed, isTargetAllowed: isDndTargetAllowed }) }
})

let mockAncestors: Record<string, string[]>
jest.mock('@Pimcore/components/element-tree/hooks/use-element-tree', () => ({
  useElementTree: () => ({ getAncestorIds: (id: string) => mockAncestors[id] ?? [] })
}))

jest.mock('../../hooks/use-tree-class-restriction', () => ({
  useTreeClassRestriction: () => ({ isClassAllowed: (object: { className?: string }) => object.className !== 'Hidden' })
}))

let mockParentNode: { treeNodeProps?: unknown, childrenIds?: string[], page?: number, searchTerm?: string } | undefined
jest.mock('@Pimcore/components/element-tree/hooks/use-element-tree-node', () => ({
  useElementTreeNode: () => mockParentNode
}))
jest.mock('@Pimcore/components/element-tree/provider/tree-filter-provider/use-tree-filter', () => ({
  useTreeFilter: () => ({ pageSize: 30 })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  GeneralError: class GeneralError extends Error {}
}))

// The hotspot overlay is drag-and-drop plumbing; the node's contract is the hotspots it declares.
let mockHotspots: HotspotArea[] | undefined
jest.mock('@Pimcore/components/drag-and-drop/hotspot-droppable', () => ({
  HotspotDroppable: ({ hotspots, children }: { hotspots: HotspotArea[], children: React.ReactNode }) => {
    mockHotspots = hotspots
    return <div data-testid="hotspots">{children}</div>
  }
}))

const NodeStub = forwardRef<HTMLDivElement, TreeNodeProps>(function NodeStub (props, ref) {
  return (
    <div ref={ ref }>
      {props.wrapNode !== undefined ? props.wrapNode(<span>node</span>) : <span>plain node</span>}
    </div>
  )
})
const DroppableNode = withDroppable(NodeStub as unknown as typeof TreeNode)

interface TestObject {
  id: number
  parentId: number
  type: string
  className?: string
  index: number
  isLocked: boolean
  permissions: Record<string, boolean>
}

const object = (id: number, overrides: Partial<TestObject> = {}): TestObject => ({
  id,
  parentId: 1,
  type: 'object',
  className: 'Car',
  index: id,
  isLocked: false,
  permissions: { create: true, settings: true },
  ...overrides
})

const target = object(10, { index: 2 })

// null renders a node without a data object.
const renderNode = (targetObject: TestObject | null = target, childrenSortBy?: string): void => {
  mockParentNode = childrenSortBy === undefined
    ? undefined
    : { treeNodeProps: { metaData: { dataObject: { childrenSortBy } } }, childrenIds: ['9', '10', '11', '12'], page: 1 }

  const props: Partial<TreeNodeProps> = {
    id: String(targetObject?.id ?? 0),
    parentId: '1',
    metaData: targetObject === null ? {} : { dataObject: targetObject }
  }
  render(<DroppableNode { ...(props as TreeNodeProps) } />)
}

const dragInfo = (type: string, data: unknown): DragAndDropInfo => {
  const info: DragAndDropInfo = { type, data, icon: { type: 'name', value: 'x' }, title: 'x' }
  return info
}
const single = (dragged: TestObject): DragAndDropInfo => dragInfo('data-object', dragged)
const list = (...dragged: TestObject[]): DragAndDropInfo => dragInfo('data-object-list', dragged)
const assetDrag = (): DragAndDropInfo => dragInfo('asset', { id: 5 })

const hotspot = (id: string): HotspotArea => mockHotspots!.find((area) => area.id === id)!
const isValid = (id: string, info: DragAndDropInfo): boolean => {
  const area = hotspot(id)
  const context = typeof area.isValidContext === 'function' ? area.isValidContext(info) : area.isValidContext
  return context && (area.isValidData?.(info) ?? true)
}

describe('withDroppable (data-object tree)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHotspots = undefined
    mockAncestors = {}
  })

  describe('nodes that are no drop target', () => {
    it('renders a node without a data object plainly', () => {
      renderNode(null)

      expect(screen.getByText('plain node')).toBeInTheDocument()
      expect(mockHotspots).toBeUndefined()
    })

    it('renders a target the user may not create children in plainly', () => {
      renderNode(object(10, { permissions: { create: false, settings: true } }))

      expect(screen.getByText('plain node')).toBeInTheDocument()
      expect(mockHotspots).toBeUndefined()
    })
  })

  describe('hotspot layout', () => {
    it('has a single move-into hotspot below a keyed parent', () => {
      renderNode(target, 'key')

      expect(mockHotspots!.map((area) => area.id)).toEqual(['drop-middle'])
    })

    it('treats a node without a parent in the tree as keyed', () => {
      renderNode(target)

      expect(mockHotspots!.map((area) => area.id)).toEqual(['drop-middle'])
    })

    it('adds sort-before and sort-after hotspots below an index-sorted parent', () => {
      renderNode(target, 'index')

      expect(mockHotspots!.map((area) => [area.id, area.position.y, area.position.height])).toEqual([
        ['sorting-top', 0, '30%'],
        ['drop-middle', '30%', '40%'],
        ['sorting-bottom', '70%', '30%']
      ])
    })
  })

  describe('moving into the node', () => {
    beforeEach(() => { renderNode(target, 'key') })

    it('accepts a movable object and moves it below the target', () => {
      const dragged = object(20, { parentId: 3 })

      expect(isValid('drop-middle', single(dragged))).toBe(true)
      hotspot('drop-middle').onDrop(single(dragged))

      expect(mockMoveMultiple).toHaveBeenCalledWith({
        currentElements: [{ id: 20, parentId: 3 }],
        targetElement: { id: 10, parentId: 1 },
        skippedCount: 0
      })
    })

    it('moves the acceptable part of a set and reports how many were skipped', () => {
      hotspot('drop-middle').onDrop(list(
        object(20),
        object(21, { type: 'variant' }),
        object(22, { permissions: { create: true, settings: false } }),
        object(23, { isLocked: true }),
        object(24, { className: 'Hidden' }),
        object(25)
      ))

      expect(mockMoveMultiple).toHaveBeenCalledWith(expect.objectContaining({
        currentElements: [{ id: 20, parentId: 1 }, { id: 25, parentId: 1 }],
        skippedCount: 4
      }))
    })

    it('moves only the topmost objects of a set that contains parent and child', () => {
      hotspot('drop-middle').onDrop(list(object(20, { parentId: 3 }), object(21, { parentId: 20 })))

      expect(mockMoveMultiple).toHaveBeenCalledWith(expect.objectContaining({
        currentElements: [{ id: 20, parentId: 3 }],
        skippedCount: 1
      }))
    })

    it.each([
      ['the target itself', object(10)],
      ['an ancestor of the target', object(3)]
    ])('refuses a set containing %s', (_label, member) => {
      mockAncestors = { 10: ['1', '3'] }
      const info = list(object(20), member)

      expect(isValid('drop-middle', info)).toBe(false)
      hotspot('drop-middle').onDrop(info)

      expect(mockMoveMultiple).not.toHaveBeenCalled()
    })

    it.each([
      ['an asset', assetDrag()],
      ['only variants', single(object(20, { type: 'variant' }))]
    ])('refuses %s', (_label, info) => {
      expect(isValid('drop-middle', info)).toBe(false)
    })

    it('reports a failed move', async () => {
      mockMoveMultiple.mockRejectedValueOnce(new Error('boom'))

      hotspot('drop-middle').onDrop(single(object(20)))
      await Promise.resolve()
      await Promise.resolve()

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Items could not be moved' }))
    })
  })

  it('refuses every drop onto a variant', () => {
    renderNode(object(10, { type: 'variant' }), 'index')

    expect(isValid('drop-middle', single(object(20)))).toBe(false)
    expect(isValid('sorting-top', single(object(20)))).toBe(false)
    expect(isValid('sorting-top', list(object(11), object(12)))).toBe(false)
  })

  describe('sorting next to the node (index-sorted parent)', () => {
    beforeEach(() => { renderNode(target, 'index') })

    it('places a single object before the target at the target index', () => {
      expect(isValid('sorting-top', single(object(20)))).toBe(true)
      hotspot('sorting-top').onDrop(single(object(20, { parentId: 3 })))

      expect(mockMoveByIndex).toHaveBeenCalledWith({
        currentElement: { id: 20, parentId: 3 },
        targetElement: { id: 10, parentId: 1 },
        newIndex: 2
      })
    })

    it('places a single object after the target one index further', () => {
      hotspot('sorting-bottom').onDrop(single(object(20)))

      expect(mockMoveByIndex).toHaveBeenCalledWith(expect.objectContaining({ newIndex: 3 }))
    })

    it.each([
      ['a locked object', object(20, { isLocked: true })],
      ['an object of a hidden class', object(20, { className: 'Hidden' })]
    ])('refuses %s', (_label, dragged) => {
      expect(isValid('sorting-top', single(dragged))).toBe(false)
    })

    // Moving into a node and sorting a set both leave variants out; a single-object sort only
    // refuses a variant *target*, so a dragged variant can be reordered among the siblings.
    it('accepts a single dragged variant', () => {
      expect(isValid('sorting-top', single(object(20, { type: 'variant' })))).toBe(true)
    })

    // Unlike moving into the node or sorting a set, a single-object sort does not look at the
    // tree: an ancestor of the target is accepted, and the move is left to the backend to refuse.
    it('accepts a single ancestor of the target without checking the tree', () => {
      mockAncestors = { 10: ['1', '3'] }

      expect(isValid('sorting-top', single(object(3, { parentId: 1 })))).toBe(true)
    })

    it('reports a failed single sort', async () => {
      mockMoveByIndex.mockRejectedValueOnce(new Error('boom'))

      hotspot('sorting-top').onDrop(single(object(20)))
      await Promise.resolve()
      await Promise.resolve()

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Item could not be moved' }))
    })

    it('sorts a set of siblings with the index each one ends up at', () => {
      const info = list(object(11), object(12))

      expect(isValid('sorting-top', info)).toBe(true)
      hotspot('sorting-top').onDrop(info)

      expect(mockSortMultiple).toHaveBeenCalledWith({
        currentElements: [
          expect.objectContaining({ id: 11, parentId: 1, index: expect.any(Number) }),
          expect.objectContaining({ id: 12, parentId: 1, index: expect.any(Number) })
        ],
        targetElement: { id: 1 },
        skippedCount: 0
      })
    })

    it('refuses to sort a set relative to one of its own members', () => {
      const info = list(object(10), object(11))

      expect(isValid('sorting-top', info)).toBe(false)
      hotspot('sorting-top').onDrop(info)

      expect(mockSortMultiple).not.toHaveBeenCalled()
    })

    it('refuses a "set" that is reduced to a single sortable object', () => {
      expect(isValid('sorting-bottom', list(object(11), object(20, { type: 'variant' })))).toBe(false)
    })

    it('refuses to sort when a member of the parent sits on another page', () => {
      expect(isValid('sorting-top', list(object(11), object(99)))).toBe(false)
    })

    it('refuses an asset drag', () => {
      expect(isValid('sorting-top', assetDrag())).toBe(false)
    })

    it('reports a failed set sort', async () => {
      mockSortMultiple.mockRejectedValueOnce(new Error('boom'))

      hotspot('sorting-bottom').onDrop(list(object(11), object(12)))
      await Promise.resolve()
      await Promise.resolve()

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Items could not be sorted' }))
    })
  })
})
