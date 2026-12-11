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
import { configureStore } from '@reduxjs/toolkit'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { type BundleCustomReportsDetails } from '@Pimcore/modules/reports/custom-reports-api-slice-enhanced'

const REPORT = 'imported'
const REPORT_URL = `/pimcore-studio/api/bundle/custom-reports/report/${REPORT}`
const MENU_TREE_URL = '/pimcore-studio/api/bundle/custom-reports/tree'

const details = (name: string): BundleCustomReportsDetails => ({
  name,
  sql: '',
  columnConfigurations: [],
  niceName: '',
  group: '',
  groupIconClass: '',
  iconClass: '',
  menuShortcut: false,
  reportClass: '',
  chartType: '',
  modificationDate: null,
  creationDate: null,
  sharedUserNames: [],
  sharedRoleNames: [],
  sharedGlobally: false,
  dataSourceConfig: null,
  pieColumn: null,
  pieLabelColumn: null,
  xAxis: null,
  yAxis: [],
  writeable: true
})

let storeDispatch: (action: unknown) => unknown = jest.fn()

// antd-style ships untranspiled ESM, which jest does not transform.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/app/store', () => ({
  useAppDispatch: () => storeDispatch,
  injectSliceWithState: jest.fn()
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  ApiError: jest.requireActual('@Pimcore/modules/app/error-handler/classes/api-error').default,
  GeneralError: jest.fn()
}))

jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ success: jest.fn(), error: jest.fn() })
}))

jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: ({ onClick }: any) => <button onClick={ onClick }>import</button>
}))

jest.mock('@Pimcore/components/import-modal/import-modal', () => ({
  ImportModal: ({ onUploadSuccess }: any) => (
    <button
      data-testid="import-modal"
      onClick={ () => { onUploadSuccess(details(REPORT)) } }
    >
      upload
    </button>
  )
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// eslint-disable-next-line import/first
import { api } from '@Pimcore/modules/reports/custom-reports-api-slice-enhanced'
// eslint-disable-next-line import/first
import { ImportButton } from './import-button'

const jsonResponse = (payload: unknown, status = 200): Response => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json' }
})

describe('ImportButton', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('loads a report imported under the name of a deleted one from the server, also while the menu reloads', async () => {
    let reportExists = true
    let releaseMenuTree = (): void => {}
    globalThis.fetch = jest.fn(async (input: Request) => {
      if (input.method === 'DELETE') {
        reportExists = false
        return jsonResponse(null)
      }

      if (input.url.endsWith(MENU_TREE_URL)) {
        await new Promise<void>(resolve => { releaseMenuTree = resolve })
        return jsonResponse({ totalItems: 0, items: [] })
      }

      if (input.url.endsWith(REPORT_URL) && reportExists) {
        return jsonResponse(details(REPORT))
      }

      return jsonResponse({ message: `Report with name: ${REPORT} not found` }, 404)
    }) as unknown as typeof fetch

    const store = configureStore({
      reducer: { [api.reducerPath]: api.reducer },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
    })
    storeDispatch = store.dispatch
    const selectReport = api.endpoints.customReportsReport.select({ name: REPORT })

    const openTab = store.dispatch(api.endpoints.customReportsReport.initiate({ name: REPORT }))
    await openTab

    // deleting with the tab open refetches its query, which fails once the report is gone
    await store.dispatch(api.endpoints.customReportsConfigDelete.initiate({ name: REPORT }))
    await waitFor(() => { expect(selectReport(store.getState()).isError).toBe(true) })
    openTab.unsubscribe()
    reportExists = true

    let reopenedTab: typeof openTab | undefined
    const onImportSuccess = jest.fn(async () => {
      void store.dispatch(api.endpoints.customReportsGetTree.initiate(undefined, { forceRefetch: true, subscribe: false }))
      reopenedTab = store.dispatch(api.endpoints.customReportsReport.initiate({ name: REPORT }))
    })

    render(<ImportButton onImportSuccess={ onImportSuccess } />)
    fireEvent.click(screen.getByTestId('import-modal'))

    expect(onImportSuccess).toHaveBeenCalledWith(details(REPORT))
    expect(reopenedTab).toBeDefined()
    const reopened = await reopenedTab!
    expect(reopened.isSuccess).toBe(true)
    expect(reopened.data?.name).toBe(REPORT)

    releaseMenuTree()
    reopenedTab!.unsubscribe()
  })
})
