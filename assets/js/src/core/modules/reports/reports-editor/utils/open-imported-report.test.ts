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
import { waitFor } from '@testing-library/react'
import { type AppDispatch } from '@Pimcore/app/store'
import { ApiError } from '@Pimcore/modules/app/error-handler'
import {
  api,
  type BundleCustomReportsConfigurationTreeNode,
  type BundleCustomReportsDetails,
  type CustomReportsConfigGetTreeApiResponse
} from '@Pimcore/modules/reports/custom-reports-api-slice-enhanced'
import { openImportedReport } from './open-imported-report'

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  ApiError: jest.requireActual('@Pimcore/modules/app/error-handler/classes/api-error').default
}))

const report = (id: string): BundleCustomReportsConfigurationTreeNode => ({ id, text: id, cls: '', writeable: true })

const tree = (items: CustomReportsConfigGetTreeApiResponse['items']): CustomReportsConfigGetTreeApiResponse => ({
  totalItems: items.length,
  items
})

const dispatch = jest.fn() as unknown as AppDispatch

const jsonResponse = (payload: unknown, status = 200): Response => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json' }
})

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

describe('openImportedReport', () => {
  it('drops the stored custom report data, then refetches the tree before looking up the imported report', async () => {
    const calls: string[] = []
    const trackingDispatch = jest.fn(() => { calls.push('invalidate') }) as unknown as AppDispatch
    const refetch = jest.fn(async () => {
      calls.push('refetch')
      return { data: tree([report('imported')]) }
    })
    const handleOpenReport = jest.fn(() => { calls.push('open') })

    await openImportedReport({ reportName: 'imported', dispatch: trackingDispatch, refetch, handleOpenReport })

    expect(calls).toEqual(['invalidate', 'refetch', 'open'])
    expect(trackingDispatch).toHaveBeenCalledWith(api.util.invalidateTags(['Bundle Custom Reports']))
    expect(handleOpenReport).toHaveBeenCalledWith(report('imported'))
  })

  it('loads a report imported under the name of a deleted one from the server', async () => {
    const reportUrl = '/pimcore-studio/api/bundle/custom-reports/report/imported'
    let reportExists = true
    globalThis.fetch = jest.fn(async (input: Request) => {
      if (input.method === 'DELETE') {
        reportExists = false
        return jsonResponse(null)
      }

      if (input.url.endsWith(reportUrl) && reportExists) {
        return jsonResponse(details('imported'))
      }

      return jsonResponse({ message: 'Element not found' }, 404)
    }) as unknown as typeof fetch

    const store = configureStore({
      reducer: { [api.reducerPath]: api.reducer },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
    })
    const storeDispatch = store.dispatch as AppDispatch
    const selectReport = api.endpoints.customReportsReport.select({ name: 'imported' })

    const openTab = storeDispatch(api.endpoints.customReportsReport.initiate({ name: 'imported' }))
    await openTab

    // deleting with the tab open refetches its query, which fails once the report is gone
    await storeDispatch(api.endpoints.customReportsConfigDelete.initiate({ name: 'imported' }))
    await waitFor(() => { expect(selectReport(store.getState()).isError).toBe(true) })
    openTab.unsubscribe()

    reportExists = true
    let reopenedTab: typeof openTab | undefined
    await openImportedReport({
      reportName: 'imported',
      dispatch: storeDispatch,
      refetch: async () => ({ data: tree([report('imported')]) }),
      handleOpenReport: () => {
        reopenedTab = storeDispatch(api.endpoints.customReportsReport.initiate({ name: 'imported' }))
      }
    })

    const reopened = await reopenedTab!
    expect(reopened.isSuccess).toBe(true)
    expect(reopened.data?.name).toBe('imported')
    reopenedTab!.unsubscribe()
  })

  it('finds the imported report inside a group folder', async () => {
    const refetch = jest.fn(async () => ({
      data: tree([{ group: 'Sales', groupIconClass: '', children: [report('other'), report('imported')] }])
    }))
    const handleOpenReport = jest.fn()

    await openImportedReport({ reportName: 'imported', dispatch, refetch, handleOpenReport })

    expect(handleOpenReport).toHaveBeenCalledWith(report('imported'))
  })

  it('opens nothing when the refetched tree does not contain the report', async () => {
    const refetch = jest.fn(async () => ({ data: tree([report('other')]) }))
    const handleOpenReport = jest.fn()

    await openImportedReport({ reportName: 'imported', dispatch, refetch, handleOpenReport })

    expect(handleOpenReport).not.toHaveBeenCalled()
  })

  it('opens nothing when the refetch returns no data', async () => {
    const refetch = jest.fn(async () => ({}))
    const handleOpenReport = jest.fn()

    await openImportedReport({ reportName: 'imported', dispatch, refetch, handleOpenReport })

    expect(handleOpenReport).not.toHaveBeenCalled()
  })

  // RTK Query resolves a failed refetch with an `error` field instead of rejecting, which
  // would otherwise slip past the caller's `.catch` and leave the user without feedback.
  it('rejects with the api error when the refetch resolves with an error', async () => {
    const error = { status: 500, data: { message: 'Tree unavailable' } }
    const refetch = jest.fn(async () => ({ error }))
    const handleOpenReport = jest.fn()

    const result = openImportedReport({ reportName: 'imported', dispatch, refetch, handleOpenReport })

    await expect(result).rejects.toBeInstanceOf(ApiError)
    await expect(result).rejects.toMatchObject({ errorData: error })
    expect(handleOpenReport).not.toHaveBeenCalled()
  })
})
