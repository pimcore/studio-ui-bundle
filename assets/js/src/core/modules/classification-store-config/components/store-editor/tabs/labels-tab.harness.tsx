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
import { App } from 'antd'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { render, screen, waitFor } from '@testing-library/react'
import { api } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { LabelsTab } from './labels-tab'

/**
 * The Localization tab driven against a stubbed `fetch`, shared by the suites that exercise it.
 *
 * The module mocks each suite installs are its own - jest hoists them per file - but everything
 * below is the same harness, so the two suites describe one screen rather than two.
 */

export const WAIT_BUDGET = { timeout: 15000 }

export const STORE_ID = 1
const KEYS_URL = `/pimcore-studio/api/classification-store/configuration/stores/${STORE_ID}/keys`
export const LANGUAGES_URL = `/pimcore-studio/api/classification-store/labels/stores/${STORE_ID}/languages`
export const BATCH_URL = `/pimcore-studio/api/classification-store/labels/stores/${STORE_ID}/entities/key`
export const WRITE_URL = '/pimcore-studio/api/classification-store/labels/key/11'
export const FIELD_PICKER = 'classification-store.labels.field'
export const ADD_LANGUAGE = 'classification-store.labels.add-language'

const KEY = { storeId: STORE_ID, type: 'input', enabled: true }
export const KEYS = [
  { ...KEY, id: 11, name: 'weight', title: 'Weight', description: 'In kilograms' },
  { ...KEY, id: 12, name: 'colour', title: null, description: 'The paint' }
]

/**
 * Held on one object rather than as separate bindings, so a suite reads and writes the very
 * values the stub is using instead of a copy taken when it imported them.
 */
export const harness: {
  /** Every request the tab made, so the cost of a page can be counted rather than assumed. */
  requests: Array<{ url: string, method: string, body: unknown }>
  /** What the batch read answers; the blocker case is the one where every list is empty. */
  batchItems: Array<{ entityType: string, entityId: number, labels: unknown[] }>
  storedLanguages: string[]
  /** Set by a test to hold a response open, so the state while it is in flight can be asserted. */
  holdBatch: Promise<void> | null
  holdWrite: Promise<void> | null
} = { requests: [], batchItems: [], storedLanguages: [], holdBatch: null, holdWrite: null }

const jsonResponse = (payload: unknown, status = 200): Response => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json' }
})

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

/** Registers the stubs. Called at the top level of a suite, as `beforeEach` has to be. */
export const installLabelsTabHarness = (): void => {
  // The toolbar watches its own width through an observer jsdom does not provide
  beforeAll(() => {
    Object.defineProperty(globalThis, 'ResizeObserver', {
      writable: true,
      value: class {
        // jsdom lays nothing out, so there is no size to report and nothing to report it to
        observe (): void { /* nothing to measure */ }
        unobserve (): void { /* nothing was measured */ }
        disconnect (): void { /* nothing to disconnect from */ }
      }
    })
  })

  beforeEach(() => {
    harness.requests = []
    harness.storedLanguages = []
    harness.holdBatch = null
    harness.holdWrite = null
    harness.batchItems = KEYS.map((key) => ({ entityType: 'key', entityId: key.id, labels: [] }))

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      // RTK Query hands a Request through, so the url, the method and the body are read off it
      const request = input instanceof Request ? input : undefined
      // each of the three things fetch takes says its own url; none of them is stringified
      let url = ''
      if (typeof input === 'string') url = input
      else if (input instanceof URL) url = input.href
      else url = input.url
      const method = request?.method ?? init?.method ?? 'GET'
      const body = request === undefined ? init?.body : await request.clone().text()
      harness.requests.push({ url, method, body })

      if (url.startsWith(LANGUAGES_URL)) {
        return jsonResponse({ storeId: STORE_ID, languages: harness.storedLanguages })
      }

      if (url.startsWith(BATCH_URL)) {
        if (harness.holdBatch !== null) await harness.holdBatch

        return jsonResponse({ storeId: STORE_ID, entityType: 'key', items: harness.batchItems })
      }

      if (url.startsWith(KEYS_URL)) {
        return jsonResponse({ totalItems: KEYS.length, items: KEYS })
      }

      if (url.startsWith(WRITE_URL)) {
        if (harness.holdWrite !== null) await harness.holdWrite

        return jsonResponse({ entityType: 'key', entityId: 11, labels: [] })
      }

      return jsonResponse({}, 404)
    }) as unknown as typeof fetch
  })
}

export const renderTab = (): void => {
  render(
    <Provider store={ createStore() }>
      <App>
        <LabelsTab storeId={ STORE_ID } />
      </App>
    </Provider>
  )
}

export const cell = (language: string, entityId: number): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>(`_${language}-${entityId}`)

/** A cell is only rendered editable once this page's labels have arrived. */
export const editableCell = async (language: string, entityId: number): Promise<HTMLInputElement> => {
  await waitFor(() => { expect(screen.getByLabelText(`_${language}-${entityId}`)).toBeInTheDocument() }, WAIT_BUDGET)

  return cell(language, entityId)
}
