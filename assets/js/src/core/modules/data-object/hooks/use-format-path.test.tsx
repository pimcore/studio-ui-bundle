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
import { useFormatPath, type IFormatPathItem } from './use-format-path'

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

// The hook dispatches through the app store singleton; a store with just the data-object api stands in.
let mockStore: ReturnType<typeof createStore>
jest.mock('@Pimcore/app/store', () => ({
  get store () { return mockStore }
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  }
}))

const car: IFormatPathItem = { id: 5, type: 'object', fullPath: '/cars/a' }
const image: IFormatPathItem = { id: 9, type: 'asset', fullPath: '/images/b.jpg' }

const formatted = (items: Array<{ objectReference: string, formatedPath: string }>): Response =>
  new Response(JSON.stringify({ totalItems: items.length, items }), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('useFormatPath', () => {
  const originalFetch = globalThis.fetch
  let fetchMock: jest.Mock

  beforeEach(() => {
    mockStore = createStore()
    mockTrackError.mockClear()
    fetchMock = jest.fn(async (input: Request) => {
      const { targets } = await input.clone().json() as { targets: Record<string, { path: string }> }
      return formatted(Object.entries(targets).map(([reference, target]) => ({ objectReference: reference, formatedPath: `nice ${target.path}` })))
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const formatPathHook = (): ReturnType<typeof useFormatPath> => renderHook(() => useFormatPath()).result.current

  it('asks the API for the formatted paths of the field and returns them', async () => {
    const { formatPath } = formatPathHook()

    const result = await formatPath([car, image], 'related', 31)

    expect(result).toEqual({
      totalItems: 2,
      items: [
        { objectReference: 'object_5', formatedPath: 'nice /cars/a' },
        { objectReference: 'asset_9', formatedPath: 'nice /images/b.jpg' }
      ]
    })
    expect(await (fetchMock.mock.calls[0][0] as Request).json()).toEqual({
      objectId: 31,
      fieldName: 'related',
      targets: {
        object_5: { id: 5, type: 'object', label: '/cars/a', path: '/cars/a', nicePathKey: 'object_5' },
        asset_9: { id: 9, type: 'asset', label: '/images/b.jpg', path: '/images/b.jpg', nicePathKey: 'asset_9' }
      }
    })
  })

  it('answers repeated items from its cache and only requests the new ones', async () => {
    const { formatPath } = formatPathHook()
    await formatPath([car], 'related', 31)

    const result = await formatPath([car, image], 'related', 31)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const secondRequest = await (fetchMock.mock.calls[1][0] as Request).json() as { targets: Record<string, unknown> }
    expect(Object.keys(secondRequest.targets)).toEqual(['asset_9'])
    expect(result!.items).toEqual([
      { objectReference: 'object_5', formatedPath: 'nice /cars/a' },
      { objectReference: 'asset_9', formatedPath: 'nice /images/b.jpg' }
    ])
  })

  it('makes no request when everything is cached', async () => {
    const { formatPath } = formatPathHook()
    await formatPath([car], 'related', 31)

    expect(await formatPath([car], 'related', 31)).toEqual({ totalItems: 1, items: [{ objectReference: 'object_5', formatedPath: 'nice /cars/a' }] })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('keys the cache by object and field', async () => {
    const { formatPath, hasUncachedItems } = formatPathHook()
    await formatPath([car], 'related', 31)

    expect(hasUncachedItems([car], 'related', 31)).toBe(false)
    expect(hasUncachedItems([car], 'other', 31)).toBe(true)
    expect(hasUncachedItems([car], 'related', 32)).toBe(true)
  })

  it('answers from the cache only when asked to, without requesting the rest', async () => {
    const { formatPath } = formatPathHook()
    await formatPath([car], 'related', 31)

    expect(await formatPath([car, image], 'related', 31, true)).toEqual({ totalItems: 1, items: [{ objectReference: 'object_5', formatedPath: 'nice /cars/a' }] })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not cache paths the API did not return', async () => {
    fetchMock.mockImplementationOnce(async () => formatted([{ objectReference: 'object_5', formatedPath: 'nice' }]))
    const { formatPath, hasUncachedItems } = formatPathHook()

    await formatPath([car, image], 'related', 31)

    expect(hasUncachedItems([car], 'related', 31)).toBe(false)
    expect(hasUncachedItems([image], 'related', 31)).toBe(true)
  })

  it('reports a failed request and returns nothing', async () => {
    fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify({ message: 'nope' }), { status: 500, headers: { 'Content-Type': 'application/json' } }))
    const { formatPath, hasUncachedItems } = formatPathHook()

    expect(await formatPath([car], 'related', 31)).toBeUndefined()
    expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: expect.objectContaining({ status: 500 }) }))
    expect(hasUncachedItems([car], 'related', 31)).toBe(true)
  })

  it('returns an empty result for no items', async () => {
    expect(await formatPathHook().formatPath([], 'related', 31)).toEqual({ totalItems: 0, items: [] })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
