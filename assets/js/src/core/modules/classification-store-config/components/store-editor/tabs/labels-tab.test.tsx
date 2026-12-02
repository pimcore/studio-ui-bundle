/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// trackError runs for real and ends at this service, which needs the application shell's modal
// instance. Only the sink is replaced, so what is asserted is a reported error.
jest.mock('@Pimcore/modules/app/error-handler/services/error-modal-service', () => ({
  ErrorModalService: { setModalInstance: jest.fn(), showError: jest.fn() }
}))

// antd-style ships untranspiled ESM, which jest does not transform
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/modules/ant-design/hooks/use-css-component-hash', () => ({
  useCssComponentHash: () => ''
}))

// The grid styles reach antd-style directly, which needs the antd theme token
jest.mock('@Pimcore/components/grid/grid.styles', () => ({
  useStyles: () => ({ styles: { grid: 'grid', disabledGrid: 'disabled-grid', headerRow: 'header-row' } })
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => {} }
}))

// The SDK barrels pull in the whole application down to untranspiled ESM; the grid reaches them
// through the shared components it is built from.
jest.mock('@sdk/components', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkComponentsMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)
jest.mock('@sdk/app', () => ({
  ...jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock,
  useInjection: () => ({ getDynamicType: () => undefined })
}))
jest.mock('@sdk/modules/element', () => ({}))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => <span /> }))

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({ getDynamicType: () => undefined })
}))

// The installation of this test has enabled these two.
jest.mock('@Pimcore/modules/classification-store-config/hooks/use-configured-languages', () => ({
  useConfiguredLanguages: () => ({ languages: ['en', 'de'], defaultLanguage: 'en' })
}))

// The real picker is antd's; a native select is the same contract and is readable from a test.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, value, onChange, placeholder, mode, ...rest }: any) => (
    <select
      aria-label={ rest['aria-label'] }
      multiple={ mode === 'multiple' }
      onChange={ (event) => {
        const picked = [...event.target.selectedOptions].map((option) => option.value)
        onChange(mode === 'multiple' ? picked : picked[0])
      } }
      value={ value ?? (mode === 'multiple' ? [] : '') }
    >
      {mode !== 'multiple' && <option value="">{placeholder}</option>}
      {(options ?? []).map((option: any) => (
        <option
          key={ option.value }
          value={ option.value }
        >
          {option.label}
        </option>
      ))}
    </select>
  )
}))

jest.mock('@Pimcore/components/content-layout/content-layout', () => ({
  ContentLayout: ({ children, renderTopBar }: any) => (
    <div>
      {renderTopBar}
      {children}
    </div>
  )
}))

jest.mock('@Pimcore/components/pagination/pagination', () => ({ Pagination: () => <div /> }))

jest.mock('@Pimcore/components/search-input/search-input', () => ({ SearchInput: () => <div /> }))

// The real cell resolves its renderer through the dynamic type registry. This stand-in shows the
// value, says whether the column declared itself editable, and reports an edit the way the
// registered input cell does.
jest.mock('@Pimcore/components/grid/columns/default-cell', () => ({
  DefaultCell: (props: any) => {
    if (props.column.columnDef.meta?.editable !== true) {
      return <span data-testid={ `ro-${String(props.column.id)}` }>{String(props.getValue() ?? '')}</span>
    }

    return (
      <input
        aria-label={ `${String(props.column.id)}-${String(props.row.original.rowId)}` }
        onChange={ (event: { target: { value: string } }) => {
          props.table.options.meta.onUpdateCellData({
            rowIndex: props.row.index,
            columnId: props.column.id,
            value: event.target.value,
            rowData: props.row.original
          })
        } }
        value={ String(props.getValue() ?? '') }
      />
    )
  }
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { App } from 'antd'
// eslint-disable-next-line import/first
import { Provider } from 'react-redux'
// eslint-disable-next-line import/first
import { configureStore } from '@reduxjs/toolkit'
// eslint-disable-next-line import/first
import { render, screen, waitFor } from '@testing-library/react'
// eslint-disable-next-line import/first
import userEvent from '@testing-library/user-event'
// eslint-disable-next-line import/first
import { api } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
// eslint-disable-next-line import/first
import { LabelsTab } from './labels-tab'

jest.setTimeout(60000)

const WAIT_BUDGET = { timeout: 15000 }

const STORE_ID = 1
const KEYS_URL = `/pimcore-studio/api/classification-store/configuration/stores/${STORE_ID}/keys`
const LANGUAGES_URL = `/pimcore-studio/api/classification-store/labels/stores/${STORE_ID}/languages`
const BATCH_URL = `/pimcore-studio/api/classification-store/labels/stores/${STORE_ID}/entities/key`
const WRITE_URL = '/pimcore-studio/api/classification-store/labels/key/11'
const FIELD_PICKER = 'classification-store.labels.field'
const ADD_LANGUAGE = 'classification-store.labels.add-language'

const KEY = { storeId: STORE_ID, type: 'input', enabled: true }
const KEYS = [
  { ...KEY, id: 11, name: 'weight', title: 'Weight', description: 'In kilograms' },
  { ...KEY, id: 12, name: 'colour', title: null, description: 'The paint' }
]

/** Every request the tab made, so the cost of a page can be counted rather than assumed. */
let requests: Array<{ url: string, method: string, body: unknown }>
/** What the batch read answers; the blocker case is the one where every list is empty. */
let batchItems: Array<{ entityType: string, entityId: number, labels: unknown[] }>
let storedLanguages: string[]

const jsonResponse = (payload: unknown, status = 200): Response => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json' }
})

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

// The toolbar watches its own width through an observer jsdom does not provide
beforeAll(() => {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    writable: true,
    value: class {
      observe (): void {}
      unobserve (): void {}
      disconnect (): void {}
    }
  })
})

beforeEach(() => {
  requests = []
  storedLanguages = []
  batchItems = KEYS.map((key) => ({ entityType: 'key', entityId: key.id, labels: [] }))

  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    // RTK Query hands a Request through, so the url, the method and the body are read off it
    const request = input instanceof Request ? input : undefined
    const url = request?.url ?? String(input)
    const method = request?.method ?? init?.method ?? 'GET'
    const body = request === undefined ? init?.body : await request.clone().text()
    requests.push({ url, method, body })

    if (url.startsWith(LANGUAGES_URL)) {
      return jsonResponse({ storeId: STORE_ID, languages: storedLanguages })
    }

    if (url.startsWith(BATCH_URL)) {
      return jsonResponse({ storeId: STORE_ID, entityType: 'key', items: batchItems })
    }

    if (url.startsWith(KEYS_URL)) {
      return jsonResponse({ totalItems: KEYS.length, items: KEYS })
    }

    if (url.startsWith(WRITE_URL)) {
      return jsonResponse({ entityType: 'key', entityId: 11, labels: [] })
    }

    return jsonResponse({}, 404)
  }) as unknown as typeof fetch
})

const renderTab = (): void => {
  render(
    <Provider store={ createStore() }>
      <App>
        <LabelsTab storeId={ STORE_ID } />
      </App>
    </Provider>
  )
}

const cell = (language: string, entityId: number): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>(`_${language}-${entityId}`)

describe('a store that holds no label at all', () => {
  /**
   * The blocker, and the reason the screen was rebuilt: five of seven stores on the demo hold no
   * label. The old screen answered such a store with "no language to translate from" and nothing
   * else.
   */
  it('still draws a row per entity, with the entity own text, and a cell per language', async () => {
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    expect(screen.getByText('colour')).toBeInTheDocument()
    expect(screen.getByText('Weight')).toBeInTheDocument()

    expect(cell('en', 11).value).toBe('')
    expect(cell('de', 11).value).toBe('')
    expect(cell('en', 12).value).toBe('')
    expect(cell('de', 12).value).toBe('')
  })

  it('opens on the languages the installation enabled and on nothing else', async () => {
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    expect(screen.queryByLabelText('_fr-11')).not.toBeInTheDocument()
  })

  it('writes the language of the cell and nothing else', async () => {
    const user = userEvent.setup({ delay: null })
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)
    await user.type(cell('de', 11), 'G')

    await waitFor(() => {
      expect(requests.some((request) => request.method === 'PUT')).toBe(true)
    }, WAIT_BUDGET)

    const write = requests.find((request) => request.method === 'PUT')!
    expect(write.url).toBe(WRITE_URL)
    expect(JSON.parse(String(write.body))).toEqual({
      labels: [{ language: 'de', title: 'G', description: '' }]
    })
  })

  it('reads the labels of the whole page in one request rather than one per row', async () => {
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    const batchReads = requests.filter((request) => request.url.startsWith(BATCH_URL))
    expect(batchReads).toHaveLength(1)
    expect(batchReads[0].url).toContain('entityIds=11%2C12')
    expect(requests.filter((request) => /\/labels\/key\/\d+$/.test(request.url))).toHaveLength(0)
  })
})
