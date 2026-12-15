/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { act, renderHook } from '@testing-library/react'
import { api, type AssetGetGridApiArg, type AssetGetGridApiResponse } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
import { useInlineEditApiUpdate } from './use-inline-edit-api-update'

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

let mockStore: ReturnType<typeof createStore>
jest.mock('@sdk/app', () => ({
  useAppDispatch: () => mockStore.dispatch
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  }
}))

const gridArgs: AssetGetGridApiArg = { body: { folderId: 1, columns: [] } }

const gridData = (): AssetGetGridApiResponse => ({
  totalItems: 2,
  items: [
    {
      id: 7,
      isLocked: false,
      permissions: {},
      columns: [
        { key: 'title', locale: null, value: 'Old', type: 'metadata.input' },
        { key: 'title', locale: 'en', value: 'Old EN', type: 'metadata.input' }
      ]
    },
    {
      id: 8,
      isLocked: false,
      permissions: {},
      columns: [{ key: 'title', locale: 'en', value: 'Other', type: 'metadata.input' }]
    }
  ]
} as unknown as AssetGetGridApiResponse)

const cachedGrid = (): AssetGetGridApiResponse | undefined =>
  api.endpoints.assetGetGrid.select(gridArgs)(asNever(mockStore.getState())).data

const renderInlineEdit = (): ReturnType<typeof useInlineEditApiUpdate> => {
  const { result } = renderHook(() => useInlineEditApiUpdate(), {
    wrapper: ({ children }) => <Provider store={ mockStore }>{children}</Provider>
  })
  return result.current
}

// The hook's event types carry the full grid column; the hook reads key, locale and type.
const asNever = (value: unknown): never => value as never

const update = (id: number, key: string, locale: string | null, value: unknown): unknown => ({
  id,
  column: { key, locale, type: 'metadata.input' },
  value
})

const cacheEvent = (eventUpdate: unknown): never => asNever({ update: eventUpdate, getGetRequestArgs: gridArgs })
const apiEvent = (eventUpdate: unknown): never => asNever({ update: eventUpdate })

describe('useInlineEditApiUpdate', () => {
  const originalFetch = globalThis.fetch
  let fetchMock: jest.Mock

  beforeEach(async () => {
    mockStore = createStore()
    mockTrackError.mockClear()
    fetchMock = jest.fn(async () => new Response(null, { status: 200 }))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await mockStore.dispatch(asNever(api.util.upsertQueryData('assetGetGrid', gridArgs, gridData())))
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  describe('updateCache', () => {
    it('writes the value into the matching row, column and locale of the cached grid', () => {
      const { updateCache } = renderInlineEdit()

      act(() => { updateCache(cacheEvent(update(7, 'title', 'en', 'New EN'))) })

      expect(cachedGrid()!.items[0].columns).toEqual([
        expect.objectContaining({ locale: null, value: 'Old' }),
        expect.objectContaining({ locale: 'en', value: 'New EN' })
      ])
      expect(cachedGrid()!.items[1].columns![0].value).toBe('Other')
    })

    it('leaves the cache unchanged for a row that is not in it', () => {
      const { updateCache } = renderInlineEdit()

      act(() => { updateCache(cacheEvent(update(99, 'title', 'en', 'New'))) })

      expect(cachedGrid()).toEqual(gridData())
    })

    it('can be undone through the returned patch', () => {
      const { updateCache } = renderInlineEdit()
      let patch: ReturnType<ReturnType<typeof useInlineEditApiUpdate>['updateCache']> | undefined

      act(() => { patch = updateCache(cacheEvent(update(7, 'title', null, 'New'))) })
      act(() => { patch!.undo() })

      expect(cachedGrid()).toEqual(gridData())
    })
  })

  describe('updateApiData', () => {
    it('patches the asset metadata with the column key, locale, type and value', async () => {
      const { updateApiData } = renderInlineEdit()

      await act(async () => { await updateApiData(apiEvent(update(7, 'title', 'en', 'New EN'))) })

      const request = fetchMock.mock.calls[0][0] as Request
      expect(request.method).toBe('PATCH')
      expect(await request.json()).toEqual({
        data: [{ id: 7, metadata: [{ name: 'title', language: 'en', data: 'New EN', type: 'metadata.input' }] }]
      })
      expect(mockTrackError).not.toHaveBeenCalled()
    })

    it('reports a failed patch as an API error and returns the result', async () => {
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ message: 'denied' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      }))
      const { updateApiData } = renderInlineEdit()
      let result: Awaited<ReturnType<ReturnType<typeof useInlineEditApiUpdate>['updateApiData']>> | undefined

      await act(async () => { result = await updateApiData(apiEvent(update(7, 'title', 'en', 'x'))) })

      expect(result!.error).toEqual(expect.objectContaining({ status: 403 }))
      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: result!.error }))
    })
  })
})
