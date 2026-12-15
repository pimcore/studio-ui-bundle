/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo, useState } from 'react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { api } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
// Registers the ASSET_GRID tag type on the shared api, as the running app does.
import '@Pimcore/modules/element/element-api-slice-enhanced'
import { type BatchEdit, BatchEditContext } from './batch-edit-provider'
import { BatchEditModal } from './batch-edit-modal'

const FOLDER_ID = 1
const GRID_URL = '/pimcore-studio/api/assets/grid'

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

let mockSelectedRows: Record<string, boolean>
const mockDeselectRows = jest.fn()
jest.mock('@Pimcore/modules/element/listing/decorators/row-selection/context-layer/provider/use-row-selection', () => ({
  useRowSelection: () => ({ selectedRows: mockSelectedRows, deselectRows: mockDeselectRows })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  }
}))

const mockRunJob = jest.fn(async () => {})
jest.mock('@Pimcore/app/depency-injection', () => ({
  container: { get: () => ({ runJob: mockRunJob }) }
}))

const mockRefreshGrid = jest.fn(async () => {})
jest.mock('@Pimcore/modules/element/actions/refresh-grid/use-refresh-grid', () => ({
  useRefreshGrid: () => ({ refreshGrid: mockRefreshGrid })
}))

jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useElementContext: () => ({ id: FOLDER_ID, elementType: 'asset' })
}))

jest.mock('@Pimcore/modules/element/listing/abstract/settings/use-settings', () => ({
  useSettings: () => ({
    useDataQueryHelper: () => ({
      getArgs: () => ({ body: { folderId: FOLDER_ID, filters: { page: 2, pageSize: 20, columnFilters: [{ key: 'title' }] } } })
    })
  })
}))

jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/use-available-columns', () => ({
  useAvailableColumns: () => ({ availableColumns: [] })
}))
jest.mock('@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver', () => ({
  useDynamicTypeResolver: () => ({ hasType: () => true })
}))
jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => ({ contentLanguages: [] })
}))

// The footer's menu components reach the SDK barrel; icons resolve through the DI container.
jest.mock('@sdk/components', () => ({
  ...jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkComponentsMock,
  Icon: () => null
}))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@sdk/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)

// The column picker and the per-row editors have their own suites; the modal's job is to turn
// the batch-edit rows into the right request for the current selection.
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/view-layer/components/fields-to-add-panel/fields-to-add-panel', () => ({
  FieldsToAddPanel: () => null
}))
jest.mock('./batch-edit-list-container', () => ({
  BatchEditListContainer: () => null
}))

// Multi-asset and folder edits run as execution-engine jobs; capture what they are built with.
jest.mock('@Pimcore/modules/execution-engine/jobs/batch-edit/asset-batch-edit-job', () => ({
  AssetBatchEditJob: class AssetBatchEditJob {
    constructor (public readonly options: Record<string, unknown>) {}
  }
}))
jest.mock('@Pimcore/modules/execution-engine/jobs/batch-edit/asset-folder-batch-edit-job', () => ({
  AssetFolderBatchEditJob: class AssetFolderBatchEditJob {
    constructor (public readonly options: Record<string, unknown>) {}
  }
}))

const titleEdit = { key: 'title', type: 'metadata.input', group: ['metadata'], locale: 'en', rowId: 'row-1' } as unknown as BatchEdit

const BatchEditHost = ({ edits, onOpenChange }: { edits: BatchEdit[], onOpenChange: jest.Mock }): React.JSX.Element => {
  const [batchEdits, setBatchEdits] = useState(edits)
  const [open, setOpen] = useState(true)
  const value = useMemo(() => ({ batchEdits, setBatchEdits }), [batchEdits])

  return (
    <BatchEditContext.Provider value={ value }>
      <BatchEditModal
        batchEditModalOpen={ open }
        setBatchEditModalOpen={ (next) => { onOpenChange(next); setOpen(next) } }
      />
    </BatchEditContext.Provider>
  )
}

const getUrl = (input: RequestInfo | URL): string => input instanceof Request ? input.url : input.toString()

describe('BatchEditModal (assets)', () => {
  const originalFetch = globalThis.fetch
  let fetchMock: jest.Mock
  let store: ReturnType<typeof createStore>

  beforeEach(() => {
    store = createStore()
    mockSelectedRows = {}
    mockDeselectRows.mockClear()
    mockRunJob.mockClear()
    mockRefreshGrid.mockClear()
    mockTrackError.mockClear()
    fetchMock = jest.fn(async (input: Request) => {
      if (input.method === 'PATCH') {
        return new Response(null, { status: 200 })
      }
      return new Response(JSON.stringify({ items: [], totalItems: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const renderModal = (edits: BatchEdit[] = [titleEdit]): jest.Mock => {
    const onOpenChange = jest.fn()
    render(
      <Provider store={ store }>
        <BatchEditHost
          edits={ edits }
          onOpenChange={ onOpenChange }
        />
      </Provider>
    )
    return onOpenChange
  }

  const apply = (): void => {
    fireEvent.click(screen.getByRole('button', { name: 'batch-edit.modal-footer.apply-changes' }))
  }

  const countGridRequests = (): number => fetchMock.mock.calls.filter(([input]) => getUrl(input as Request).endsWith(GRID_URL)).length

  describe('footer', () => {
    it('offers apply and discard only once there is a batch-edit row', () => {
      renderModal([])

      expect(screen.queryByRole('button', { name: 'batch-edit.modal-footer.apply-changes' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'batch-edit.modal-footer.discard-all-changes' })).not.toBeInTheDocument()
    })

    it('discards all rows', () => {
      renderModal()

      fireEvent.click(screen.getByRole('button', { name: 'batch-edit.modal-footer.discard-all-changes' }))

      expect(screen.queryByRole('button', { name: 'batch-edit.modal-footer.apply-changes' })).not.toBeInTheDocument()
    })
  })

  it('closes when applying', () => {
    const onOpenChange = renderModal()

    apply()

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('edits the whole folder, with the listing filters but without paging, when no row is selected', async () => {
    renderModal()

    apply()

    await waitFor(() => { expect(mockRunJob).toHaveBeenCalledTimes(1) })
    const job = (mockRunJob.mock.calls[0] as unknown as [{ constructor: { name: string }, options: Record<string, unknown> }])[0]
    expect(job.constructor.name).toBe('AssetFolderBatchEditJob')
    expect(job.options).toEqual(expect.objectContaining({
      folderId: FOLDER_ID,
      assetContextId: FOLDER_ID,
      patches: [{ name: 'title', language: 'en', data: undefined, type: 'metadata.input' }],
      filters: { columnFilters: [{ key: 'title' }] },
      refreshGrid: mockRefreshGrid
    }))
  })

  it('edits the selected assets as a job and deselects them when it finishes', async () => {
    mockSelectedRows = { 7: true, 8: true }
    renderModal()

    apply()

    await waitFor(() => { expect(mockRunJob).toHaveBeenCalledTimes(1) })
    const job = (mockRunJob.mock.calls[0] as unknown as [{ constructor: { name: string }, options: { onFinish: () => void } & Record<string, unknown> }])[0]
    expect(job.constructor.name).toBe('AssetBatchEditJob')
    expect(job.options).toEqual(expect.objectContaining({
      selectedRowsIds: [7, 8],
      assetContextId: FOLDER_ID,
      patches: [{ name: 'title', language: 'en', data: undefined, type: 'metadata.input' }],
      refreshGrid: mockRefreshGrid
    }))

    expect(mockDeselectRows).not.toHaveBeenCalled()
    job.options.onFinish()
    expect(mockDeselectRows).toHaveBeenCalledWith([7, 8])
  })

  describe('a single selected asset', () => {
    beforeEach(() => {
      mockSelectedRows = { 7: true }
    })

    it('is patched directly and deselected on success', async () => {
      renderModal()

      apply()

      await waitFor(() => { expect(mockDeselectRows).toHaveBeenCalledWith([7]) })
      const patch = fetchMock.mock.calls.map(([input]) => input as Request).find((request) => request.method === 'PATCH')!
      expect(await patch.json()).toEqual({
        data: [{ id: 7, metadata: [{ name: 'title', language: 'en', type: 'metadata.input' }] }]
      })
      expect(mockRunJob).not.toHaveBeenCalled()
    })

    it('reports a failed patch and keeps the asset selected', async () => {
      fetchMock.mockImplementation(async () => new Response(JSON.stringify({ message: 'denied' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      }))
      renderModal()

      apply()

      await waitFor(() => {
        expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({
          requestError: expect.objectContaining({ status: 403 })
        }))
      })
      expect(mockDeselectRows).not.toHaveBeenCalled()
    })

    // Characterization of a defect: unlike the multi-asset and folder jobs (refreshGrid) and the
    // data-object modal (dispatch(invalidateTags(DATA_OBJECT_GRID_ID(folderId)))), nothing refreshes
    // the listing after a single-asset edit. The modal builds api.util.invalidateTags(ASSET_GRID_ID(assetId))
    // but never dispatches it (and the grid is tagged by folder id), and assetPatchById only
    // invalidates the asset's detail tags.
    it('does not refetch or refresh the listing after the edit', async () => {
      await store.dispatch(api.endpoints.assetGetGrid.initiate({ body: { folderId: FOLDER_ID, columns: [] } }) as never)
      expect(countGridRequests()).toBe(1)
      renderModal()

      apply()

      await waitFor(() => { expect(mockDeselectRows).toHaveBeenCalledWith([7]) })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(countGridRequests()).toBe(1)
      expect(mockRefreshGrid).not.toHaveBeenCalled()
    })
  })
})
