/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { configureStore } from '@reduxjs/toolkit'
import { renderHook } from '@testing-library/react'
import { api } from '@Pimcore/modules/data-object/data-object-api-slice-enhanced'
import { useDeleteAllMenuItem } from './use-delete-all-menu-item'

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

let mockStore: ReturnType<typeof createStore>
jest.mock('@Pimcore/app/store', () => ({
  useAppDispatch: () => mockStore.dispatch
}))

let mockFolder: { id: number, type: string } | undefined
jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useElementContext: () => ({ id: 4 })
}))
jest.mock('@Pimcore/modules/data-object/hooks/use-data-object-draft', () => ({
  useDataObjectDraft: () => ({ dataObject: mockFolder })
}))

const mockConfirmBatchDelete = jest.fn(async (_ids: number[], _rows: unknown) => {})
jest.mock('@Pimcore/modules/data-object/actions/batch-delete/use-batch-delete', () => ({
  useBatchDelete: () => ({ confirmBatchDelete: mockConfirmBatchDelete })
}))

const mockInfo = jest.fn()
const mockWarning = jest.fn()
jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ info: mockInfo, warning: mockWarning })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  }
}))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))

const child = (id: number, overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  fullPath: `/cars/${id}`,
  isLocked: false,
  permissions: { delete: true },
  ...overrides
})

const treeResponse = (items: unknown[], totalItems: number): Response =>
  new Response(JSON.stringify({ items, totalItems }), { status: 200, headers: { 'Content-Type': 'application/json' } })

const getUrl = (input: RequestInfo | URL): URL => new URL(input instanceof Request ? input.url : input.toString(), 'http://localhost')

describe('useDeleteAllMenuItem', () => {
  const originalFetch = globalThis.fetch
  let fetchMock: jest.Mock

  beforeEach(() => {
    jest.clearAllMocks()
    mockStore = createStore()
    mockFolder = { id: 4, type: 'folder' }
    fetchMock = jest.fn(async () => treeResponse([child(10), child(11)], 2))
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const menuItem = (hasSelectedItems = false): { key?: unknown, hidden?: boolean, onClick: () => Promise<void> } =>
    renderHook(() => useDeleteAllMenuItem(hasSelectedItems)).result.current as unknown as { key?: unknown, hidden?: boolean, onClick: () => Promise<void> }

  describe('visibility', () => {
    it('is offered for a folder listing with nothing selected', () => {
      expect(menuItem().hidden).toBe(false)
    })

    it.each([
      ['with a selection', { id: 4, type: 'folder' }, true],
      ['for an object (e.g. its variants listing)', { id: 4, type: 'object' }, false],
      ['for the root folder', { id: 1, type: 'folder' }, false],
      ['before the folder has loaded', undefined, false]
    ])('is hidden %s', (_label, folder, hasSelectedItems) => {
      mockFolder = folder

      expect(menuItem(hasSelectedItems).hidden).toBe(true)
    })
  })

  it('loads all children of the folder, folders included, and confirms deleting them with their paths', async () => {
    await menuItem().onClick()

    const url = getUrl(fetchMock.mock.calls[0][0] as Request)
    expect(url.pathname).toBe('/pimcore-studio/api/data-objects/tree')
    expect(Object.fromEntries(url.searchParams)).toEqual(expect.objectContaining({ parentId: '4', page: '1', pageSize: '1000', excludeFolders: 'false' }))
    expect(mockConfirmBatchDelete).toHaveBeenCalledWith([10, 11], { 10: { fullpath: '/cars/10' }, 11: { fullpath: '/cars/11' } })
  })

  it('pages through a folder with more children than one request returns', async () => {
    fetchMock
      .mockImplementationOnce(async () => treeResponse([child(10), child(11)], 3))
      .mockImplementationOnce(async () => treeResponse([child(12)], 3))

    await menuItem().onClick()

    expect(fetchMock.mock.calls.map(([input]) => getUrl(input as Request).searchParams.get('page'))).toEqual(['1', '2'])
    expect(mockConfirmBatchDelete).toHaveBeenCalledWith([10, 11, 12], expect.anything())
  })

  it('stops paging when a page comes back empty', async () => {
    fetchMock
      .mockImplementationOnce(async () => treeResponse([child(10)], 5))
      .mockImplementationOnce(async () => treeResponse([], 5))

    await menuItem().onClick()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(mockConfirmBatchDelete).toHaveBeenCalledWith([10], expect.anything())
  })

  it('tells the user when the folder is empty', async () => {
    fetchMock.mockImplementation(async () => treeResponse([], 0))

    await menuItem().onClick()

    expect(mockInfo).toHaveBeenCalledWith('listing.actions.delete-all.empty')
    expect(mockConfirmBatchDelete).not.toHaveBeenCalled()
  })

  it.each([
    ['a child without delete permission', child(11, { permissions: { delete: false } })],
    ['a locked child', child(11, { isLocked: true })]
  ])('refuses with a warning when there is %s', async (_label, blocking) => {
    fetchMock.mockImplementation(async () => treeResponse([child(10), blocking], 2))

    await menuItem().onClick()

    expect(mockWarning).toHaveBeenCalledWith('listing.actions.delete-all.not-allowed')
    expect(mockConfirmBatchDelete).not.toHaveBeenCalled()
  })

  it('reports a failed children request and deletes nothing', async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ message: 'nope' }), { status: 500, headers: { 'Content-Type': 'application/json' } }))

    await menuItem().onClick()

    expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: expect.objectContaining({ status: 500 }) }))
    expect(mockConfirmBatchDelete).not.toHaveBeenCalled()
    expect(mockInfo).not.toHaveBeenCalled()
  })

  it('loads fresh children on every click instead of reusing the cached tree', async () => {
    const item = menuItem()

    await item.onClick()
    await item.onClick()

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
