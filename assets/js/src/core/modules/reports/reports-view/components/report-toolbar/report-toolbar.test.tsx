/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactNode, useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'

interface MockMenuItem { key: string, label: ReactNode, onClick: () => void }
interface MockMutationState { isError: boolean, error: unknown }

const mockFilters = { columnFilters: [{ property: 'country', type: 'string', operator: 'eq', value: 'AT' }] }
const mockRunJob = jest.fn()
const mockExportCsv = jest.fn()
const mockExportXlsx = jest.fn()
let mockXlsxMutationState: MockMutationState = { isError: false, error: undefined }

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/modules/reports/custom-reports-api-slice-enhanced', () => ({
  useCustomReportExportCsvMutation: () => [mockExportCsv, { isError: false, error: undefined }],
  useCustomReportExportXlsxMutation: () => [mockExportXlsx, mockXlsxMutationState]
}))
jest.mock('@Pimcore/modules/execution-engine/hooks/use-execution-engine', () => ({ useExecutionEngine: () => ({ runJob: mockRunJob }) }))
jest.mock('@Pimcore/modules/execution-engine/jobs/download/csv-download-job', () => ({ CsvDownloadJob: jest.fn() }))
jest.mock('@Pimcore/modules/execution-engine/jobs/download/xlsx-download-job', () => ({ XlsxDownloadJob: jest.fn() }))
jest.mock('@Pimcore/modules/reports/reports-view/context/grid-filter-context', () => ({ useGridFilterContext: () => ({ filters: mockFilters }) }))
jest.mock('@Pimcore/modules/reports/reports-view/reports-view.styles', () => ({ useStyles: () => ({ styles: {} }) }))
jest.mock('@Pimcore/modules/app/error-handler', () => ({ __esModule: true, default: jest.fn(), ApiError: jest.fn() }))
jest.mock('@Pimcore/components/toolbar/toolbar', () => ({ Toolbar: ({ children }: { children: ReactNode }) => <div data-testid="toolbar">{children}</div> }))
jest.mock('@Pimcore/components/flex/flex', () => ({ Flex: ({ children }: { children: ReactNode }) => <div>{children}</div> }))
jest.mock('@Pimcore/components/dropdown/dropdown', () => ({
  Dropdown: ({ children, menu }: { children: ReactNode, menu: { items: MockMenuItem[] } }) => (
    <>
      {children}
      <ul data-testid="export-menu">
        {menu.items.map((item) => (
          <li key={ item.key }>
            <button
              data-testid={ `export-menu-${item.key}` }
              onClick={ item.onClick }
              type="button"
            >{item.label}</button>
          </li>
        ))}
      </ul>
    </>
  )
}))
jest.mock('@Pimcore/components/dropdown-button/dropdown-button', () => ({
  DropdownButton: ({ children, ...props }: { children: ReactNode }) => <button { ...props }>{children}</button>
}))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@Pimcore/components/modal/modal', () => ({
  Modal: ({ open, title, onOk, onCancel, children }: { open: boolean, title: string, onOk: () => void, onCancel: () => void, children: ReactNode }) => open
    ? (
      <div
        aria-label={ title }
        role="dialog"
      >
        {children}
        <button
          onClick={ onOk }
          type="button"
        >ok</button>
        <button
          onClick={ onCancel }
          type="button"
        >cancel</button>
      </div>
      )
    : null
}))
jest.mock('@Pimcore/components/checkbox/checkbox', () => ({
  Checkbox: ({ checked, onChange, children }: { checked: boolean, onChange: React.ChangeEventHandler<HTMLInputElement>, children: ReactNode }) => (
    <label>
      <input
        checked={ checked }
        onChange={ onChange }
        type="checkbox"
      />
      {children}
    </label>
  )
}))
jest.mock('@Pimcore/components/input/input', () => ({ Input: () => null }))
jest.mock('@Pimcore/modules/reports/components/pagination/pagination', () => ({ Pagination: () => null }))

/* eslint-disable import/first */
import { ReportToolbar } from './report-toolbar'
import { XlsxDownloadJob } from '@Pimcore/modules/execution-engine/jobs/download/xlsx-download-job'
import trackError from '@Pimcore/modules/app/error-handler'
import {
  ReportToolbarControlsProvider,
  useReportToolbarControls
} from '@Pimcore/modules/reports/reports-view/context/report-toolbar-controls-context'
/* eslint-enable import/first */

// a custom report view with a control of its own: its state stays in the view
const CustomView = (): React.JSX.Element => {
  const renderToolbarControls = useReportToolbarControls()
  const [language, setLanguage] = useState('en')

  return (
    <div data-testid="custom-view">
      {renderToolbarControls(
        <button
          data-testid="language-control"
          onClick={ () => { setLanguage('de') } }
          type="button"
        >{language}</button>
      )}
      <span data-testid="view-language">{language}</span>
    </div>
  )
}

const toolbar = (): React.JSX.Element => (
  <ReportToolbar
    currentReport="sales"
    page={ 1 }
    pageSize={ 10 }
    setPage={ jest.fn() }
    setPageSize={ jest.fn() }
    showPagination={ false }
    totalItems={ 0 }
  />
)

describe('ReportToolbar controls of a custom report view', () => {
  it('shows the controls the view hands over left of the export, with the view\'s state', () => {
    render(
      <ReportToolbarControlsProvider>
        {toolbar()}
        <CustomView />
      </ReportToolbarControlsProvider>
    )

    const slot = screen.getByTestId('report-toolbar-controls')
    const control = within(slot).getByTestId('language-control')
    expect(within(screen.getByTestId('custom-view')).queryByTestId('language-control')).not.toBeInTheDocument()
    // the slot comes before the export button
    expect(slot.compareDocumentPosition(screen.getByTestId('report-export-button')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(control)
    expect(control).toHaveTextContent('de')
    expect(screen.getByTestId('view-language')).toHaveTextContent('de')
  })

  it('renders nothing for the controls outside a report tab', () => {
    render(<CustomView />)

    expect(screen.queryByTestId('language-control')).not.toBeInTheDocument()
    expect(screen.getByTestId('view-language')).toHaveTextContent('en')
  })
})

describe('ReportToolbar Excel export', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockXlsxMutationState = { isError: false, error: undefined }
    mockExportXlsx.mockReturnValue({ unwrap: async () => await Promise.resolve({ jobRunId: 42 }) })
  })

  const openExcelDialog = (): HTMLElement => {
    render(toolbar())
    fireEvent.click(screen.getByTestId('export-menu-xlsx-export'))

    return screen.getByRole('dialog', { name: 'reports.xlsx-export-modal.title' })
  }

  const startedJobAction = (): (() => Promise<number>) => {
    expect(XlsxDownloadJob).toHaveBeenCalledTimes(1)
    const [options] = jest.mocked(XlsxDownloadJob).mock.calls[0]

    return options.action
  }

  it('offers an Excel export next to the CSV export', () => {
    render(toolbar())

    expect(screen.getByTestId('export-menu-csv-export')).toHaveTextContent('reports.csv-export')
    expect(screen.getByTestId('export-menu-xlsx-export')).toHaveTextContent('reports.xlsx-export')
  })

  it('asks only whether to include the column headers, ticked by default', () => {
    const dialog = openExcelDialog()

    expect(within(dialog).getByRole('checkbox', { name: 'reports.xlsx-export-modal.include-headers' })).toBeChecked()
    expect(within(dialog).queryByText(/delimiter/)).not.toBeInTheDocument()
  })

  it('runs an Excel download job that exports the report with its filters and the headers', async () => {
    const dialog = openExcelDialog()
    fireEvent.click(within(dialog).getByRole('button', { name: 'ok' }))

    expect(mockRunJob).toHaveBeenCalledWith(jest.mocked(XlsxDownloadJob).mock.instances[0])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await expect(startedJobAction()()).resolves.toBe(42)
    expect(mockExportXlsx).toHaveBeenCalledWith({
      body: { name: 'sales', filters: mockFilters, includeHeaders: true }
    })
    expect(mockExportCsv).not.toHaveBeenCalled()
  })

  it('exports without headers when the box is unticked', async () => {
    const dialog = openExcelDialog()
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'reports.xlsx-export-modal.include-headers' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'ok' }))

    await startedJobAction()()
    expect(mockExportXlsx).toHaveBeenCalledWith({
      body: { name: 'sales', filters: mockFilters, includeHeaders: false }
    })
  })

  it('starts nothing when the dialog is cancelled', () => {
    const dialog = openExcelDialog()
    fireEvent.click(within(dialog).getByRole('button', { name: 'cancel' }))

    expect(XlsxDownloadJob).not.toHaveBeenCalled()
    expect(mockRunJob).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('reports a failed Excel export request', () => {
    mockXlsxMutationState = { isError: true, error: { status: 403 } }

    render(toolbar())

    expect(trackError).toHaveBeenCalledTimes(1)
  })
})
