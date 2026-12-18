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
 * Which cached reads a write throws away.
 *
 * The store tree lists the stores themselves, so only a write that adds, imports or renames one
 * changes it. It used to carry the tag every configuration write invalidates, which meant each
 * cell saved in the Localization grid re-read the whole tree.
 */

import { configureStore } from '@reduxjs/toolkit'
import { waitFor } from '@testing-library/react'
import { api } from './classification-store-api-slice-enhanced'

const STORE_ID = 1
const TREE_URL = '/classification-store/configuration/stores/tree'
const BATCH_URL = `/classification-store/labels/stores/${STORE_ID}/entities/key`
const KEYS_URL = `/classification-store/configuration/stores/${STORE_ID}/keys`
const GROUPS_URL = `/classification-store/configuration/stores/${STORE_ID}/groups`

let requested: string[]

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

const timesRequested = (fragment: string): number =>
  requested.filter((url) => url.includes(fragment)).length

beforeEach(() => {
  requested = []
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input)
    requested.push(url)

    return new Response(JSON.stringify({ storeId: STORE_ID, entityType: 'key', items: [], languages: [], labels: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  }) as unknown as typeof fetch
})

/** Both reads held open, so a write that invalidates their tag is answered by a re-read. */
const subscribeToListings = async (store: ReturnType<typeof createStore>): Promise<void> => {
  const body = { filters: { page: 1, pageSize: 10 } }
  store.dispatch((api.endpoints as any).classificationStoreConfigurationKeyCollection.initiate({ storeId: STORE_ID, body }))
  store.dispatch((api.endpoints as any).classificationStoreConfigurationGroupCollection.initiate({ storeId: STORE_ID, body }))

  await waitFor(() => {
    expect(timesRequested(KEYS_URL)).toBe(1)
    expect(timesRequested(GROUPS_URL)).toBe(1)
  })
}

const subscribeToBoth = async (store: ReturnType<typeof createStore>): Promise<void> => {
  store.dispatch((api.endpoints as any).classificationStoreConfigurationStoreTree.initiate())
  store.dispatch((api.endpoints as any).classificationStoreLabelStoreEntities.initiate({
    storeId: STORE_ID, entityType: 'key', entityIds: '11'
  }))

  await waitFor(() => {
    expect(timesRequested(TREE_URL)).toBe(1)
    expect(timesRequested(BATCH_URL)).toBe(1)
  })
}

describe('what a write re-reads', () => {
  it('leaves the store tree alone when a label is written', async () => {
    const store = createStore()
    await subscribeToBoth(store)

    await store.dispatch((api.endpoints as any).classificationStoreLabelUpdate.initiate({
      entityType: 'key',
      entityId: 11,
      classificationStoreLabelsUpdate: { labels: [{ language: 'de', title: 'Gewicht' }] }
    }))

    // the labels themselves are read again - that is what the write changed
    await waitFor(() => { expect(timesRequested(BATCH_URL)).toBe(2) })
    expect(timesRequested(TREE_URL)).toBe(1)
  })

  /**
   * A label on a key changes the title the KEY listing publishes, and nothing a group's listing
   * does. Before this each saved cell re-read every listing of the store.
   */
  it('re-reads the listing of the kind written, and no other', async () => {
    const store = createStore()
    await subscribeToBoth(store)
    await subscribeToListings(store)

    await store.dispatch((api.endpoints as any).classificationStoreLabelUpdate.initiate({
      entityType: 'key',
      entityId: 11,
      classificationStoreLabelsUpdate: { labels: [{ language: 'de', title: 'Gewicht' }] }
    }))

    await waitFor(() => { expect(timesRequested(KEYS_URL)).toBe(2) })
    expect(timesRequested(GROUPS_URL)).toBe(1)
    expect(timesRequested(TREE_URL)).toBe(1)
  })

  it('re-reads the group listing when a group label is written', async () => {
    const store = createStore()
    await subscribeToListings(store)

    await store.dispatch((api.endpoints as any).classificationStoreLabelUpdate.initiate({
      entityType: 'group',
      entityId: 7,
      classificationStoreLabelsUpdate: { labels: [{ language: 'de', title: 'Masse' }] }
    }))

    await waitFor(() => { expect(timesRequested(GROUPS_URL)).toBe(2) })
    expect(timesRequested(KEYS_URL)).toBe(1)
  })

  it('re-reads the store tree when a store is renamed', async () => {
    const store = createStore()
    await subscribeToBoth(store)

    await store.dispatch((api.endpoints as any).classificationStoreConfigurationStoreUpdate.initiate({
      storeId: STORE_ID,
      classificationStoreConfigurationStoreUpdate: { name: 'Renamed', description: null }
    }))

    await waitFor(() => { expect(timesRequested(TREE_URL)).toBe(2) })
  })

  it('re-reads the store tree when a store is imported', async () => {
    const store = createStore()
    await subscribeToBoth(store)

    await store.dispatch((api.endpoints as any).classificationStoreConfigurationStoreImport.initiate({
      body: {}
    }))

    await waitFor(() => { expect(timesRequested(TREE_URL)).toBe(2) })
  })
})
