/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * What the key-group relation listing actually asks the server for.
 *
 * The generated query enumerates the parameters it forwards, so a parameter the generated client
 * predates is dropped in silence rather than rejected: `distinctKeys` is the one the Keys across
 * groups tab depends on, and without it the tab is served one row per key-group assignment and
 * lists a key once per group. The slice replaces the whole query to carry it, and this reads the
 * request that reaches the wire - the only place the loss would have shown.
 */

import { configureStore } from '@reduxjs/toolkit'
import { waitFor } from '@testing-library/react'
import {
  api,
  type ClassificationStoreGetKeyGroupRelationsApiArg
} from './classification-store-api-slice-enhanced'

const RELATIONS_PATH = '/classification-store/key-group-relations'

/** The arguments the listing is read by, every one of them a parameter the query enumerates. */
const listingArgs: ClassificationStoreGetKeyGroupRelationsApiArg = {
  storeId: 1,
  classId: '7',
  fieldName: 'technicalAttributes',
  searchTerm: 'length',
  page: 2,
  pageSize: 25
}

let requested: string[]

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

/** The query string of the one request the given arguments produced. */
const requestParamsOf = async (args: ClassificationStoreGetKeyGroupRelationsApiArg): Promise<URLSearchParams> => {
  const store = createStore()

  store.dispatch((api.endpoints as any).classificationStoreGetKeyGroupRelations.initiate(args))

  await waitFor(() => {
    expect(requested).toHaveLength(1)
  })

  return new URL(requested[0], 'http://localhost').searchParams
}

beforeEach(() => {
  requested = []

  globalThis.fetch = jest.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input)

    if (url.includes(RELATIONS_PATH)) {
      requested.push(url)
    }

    return new Response(JSON.stringify({ items: [], totalItems: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  }) as unknown as typeof fetch
})

describe('the key-group relation listing request', () => {
  it('carries distinctKeys where one row per key was asked for', async () => {
    const params = await requestParamsOf({ ...listingArgs, distinctKeys: true })

    expect(params.get('distinctKeys')).toBe('true')
  })

  /**
   * Replacing the query means re-listing every parameter by hand, so each one is a parameter that
   * can be lost on an edit - and a lost `fieldName` or `page` is a listing of the wrong keys, not
   * an error.
   */
  it('carries every parameter the listing is read by alongside it', async () => {
    const params = await requestParamsOf({ ...listingArgs, distinctKeys: true })

    expect(Object.fromEntries(params)).toEqual({
      storeId: '1',
      classId: '7',
      fieldName: 'technicalAttributes',
      searchTerm: 'length',
      page: '2',
      pageSize: '25',
      distinctKeys: 'true'
    })
  })

  // every other reader of the listing sends the request it always sent
  it('leaves distinctKeys out where it was not asked for', async () => {
    const params = await requestParamsOf(listingArgs)

    expect(params.has('distinctKeys')).toBe(false)
    expect(params.get('fieldName')).toBe('technicalAttributes')
  })

  // an optional parameter nobody filled is absent rather than sent empty
  it('leaves out an optional parameter that was not given', async () => {
    const { classId, searchTerm, ...withoutOptionals } = listingArgs
    const params = await requestParamsOf({ ...withoutOptionals, distinctKeys: true })

    expect(Object.fromEntries(params)).toEqual({
      storeId: '1',
      fieldName: 'technicalAttributes',
      page: '2',
      pageSize: '25',
      distinctKeys: 'true'
    })
  })
})
