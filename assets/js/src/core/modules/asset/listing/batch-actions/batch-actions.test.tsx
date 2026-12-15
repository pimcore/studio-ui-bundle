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
import { fireEvent, render, screen } from '@testing-library/react'
import { BatchActions } from './batch-actions'

interface RowSelection {
  selectedRows?: Record<string, boolean>
  setSelectedRows: jest.Mock
  selectedRowsData: unknown
}

let mockRowSelection: RowSelection | undefined
jest.mock('@Pimcore/modules/element/listing/decorators/row-selection/context-layer/provider/use-row-selection-optional', () => ({
  useRowSelectionOptional: () => mockRowSelection
}))
jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useElementContext: () => ({ id: 4 })
}))
jest.mock('@Pimcore/modules/element/listing/abstract/settings/use-settings', () => ({
  useSettings: () => ({
    useDataQueryHelper: () => ({ getArgs: () => ({ body: { folderId: 4, filters: { columnFilters: [{ key: 'title' }] } } }) })
  })
}))

const mockConfirmBatchDelete = jest.fn(async (_ids: number[], _data: unknown, _onSuccess: () => void) => {})
jest.mock('@Pimcore/modules/asset/actions/batch-delete/use-batch-delete', () => ({
  useBatchDelete: () => ({ confirmBatchDelete: mockConfirmBatchDelete })
}))

const mockZipFolder = jest.fn()
const mockZipAssetList = jest.fn()
jest.mock('@Pimcore/modules/asset/actions/zip-download/use-zip-download', () => ({
  useZipDownload: ({ type }: { type: 'folder' | 'asset-list' }) => ({
    createZipDownload: type === 'folder' ? mockZipFolder : mockZipAssetList
  })
}))

// The modals have their own suites; here they only need to show whether they are open.
jest.mock('@Pimcore/modules/element/listing/batch-actions/csv-modal/csv-modal', () => ({
  CsvModal: ({ open }: { open: boolean }) => <div data-testid="csv-modal">{String(open)}</div>
}))
jest.mock('@Pimcore/modules/element/listing/batch-actions/xlsx-modal/xlsx-modal', () => ({
  XlsxModal: ({ open }: { open: boolean }) => <div data-testid="xlsx-modal">{String(open)}</div>
}))
jest.mock('./batch-edit-modal/batch-edit-modal', () => ({
  BatchEditModal: ({ batchEditModalOpen }: { batchEditModalOpen: boolean }) => <div data-testid="batch-edit-modal">{String(batchEditModalOpen)}</div>
}))

// The dropdown menu reaches the SDK barrel; icons resolve through the DI container.
jest.mock('@sdk/components', () => ({
  ...jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkComponentsMock,
  Icon: () => null
}))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@sdk/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)

const selection = (rows?: Record<string, boolean>): RowSelection => ({
  selectedRows: rows,
  setSelectedRows: jest.fn(),
  selectedRowsData: { 7: { id: 7 } }
})

// The dropdown opens on hover, after antd's enter delay.
const openMenu = async (): Promise<void> => {
  fireEvent.mouseEnter(screen.getByTestId('listing-batch-actions-button'))
  await screen.findByText('listing.actions.batch-edit')
}

const clickItem = async (label: string): Promise<void> => {
  fireEvent.click(await screen.findByText(label))
}

describe('BatchActions (assets)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRowSelection = selection({})
  })

  it('renders nothing without a row-selection context', () => {
    mockRowSelection = undefined

    const { container } = render(<BatchActions />)

    expect(container).toBeEmptyDOMElement()
  })

  it('labels the button by whether rows are selected', () => {
    const { unmount } = render(<BatchActions />)
    expect(screen.getByTestId('listing-batch-actions-button')).toHaveTextContent('listing.non-selected.actions')
    unmount()

    mockRowSelection = selection({ 7: true })
    render(<BatchActions />)
    expect(screen.getByTestId('listing-batch-actions-button')).toHaveTextContent('listing.actions')
  })

  it('treats a missing selection map as no selection', () => {
    mockRowSelection = selection(undefined)
    render(<BatchActions />)

    expect(screen.getByTestId('listing-batch-actions-button')).toHaveTextContent('listing.non-selected.actions')
  })

  it('opens the batch-edit modal', async () => {
    render(<BatchActions />)
    expect(screen.getByTestId('batch-edit-modal')).toHaveTextContent('false')

    await openMenu()
    await clickItem('listing.actions.batch-edit')

    expect(screen.getByTestId('batch-edit-modal')).toHaveTextContent('true')
  })

  it.each([
    ['listing.actions.csv-export', 'csv-modal'],
    ['listing.actions.xlsx-export', 'xlsx-modal']
  ])('opens the export modal from %s', async (label, modal) => {
    render(<BatchActions />)

    await openMenu()
    fireEvent.mouseEnter(screen.getByText('listing.actions.export'))
    await clickItem(label)

    expect(screen.getByTestId(modal)).toHaveTextContent('true')
  })

  describe('zip download', () => {
    it('zips the whole folder with the listing filters when nothing is selected', async () => {
      render(<BatchActions />)

      await openMenu()
      await clickItem('listing.actions.zip-download')

      expect(mockZipFolder).toHaveBeenCalledWith({
        requestData: { body: { folders: [4], filters: { columnFilters: [{ key: 'title' }] } } }
      })
      expect(mockZipAssetList).not.toHaveBeenCalled()
    })

    it('zips only the selected assets when there is a selection', async () => {
      mockRowSelection = selection({ 7: true, 9: true })
      render(<BatchActions />)

      await openMenu()
      await clickItem('listing.actions.zip-download')

      expect(mockZipAssetList).toHaveBeenCalledWith({ requestData: { body: { assets: [7, 9], parentId: 4 } } })
      expect(mockZipFolder).not.toHaveBeenCalled()
    })
  })

  describe('delete', () => {
    it('is only offered for a selection', async () => {
      render(<BatchActions />)
      await openMenu()

      expect(screen.queryByText('listing.actions.delete')).not.toBeInTheDocument()
    })

    it('confirms deleting the selected assets and clears the selection afterwards', async () => {
      mockRowSelection = selection({ 7: true })
      render(<BatchActions />)

      await openMenu()
      await clickItem('listing.actions.delete')

      expect(mockConfirmBatchDelete).toHaveBeenCalledWith([7], { 7: { id: 7 } }, expect.any(Function))
      expect(mockRowSelection.setSelectedRows).not.toHaveBeenCalled()

      mockConfirmBatchDelete.mock.calls[0][2]()
      expect(mockRowSelection.setSelectedRows).toHaveBeenCalledWith({})
    })
  })
})
