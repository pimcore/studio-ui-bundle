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

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/modules/reports/custom-reports-api-slice-enhanced', () => ({
  useCustomReportExportCsvMutation: () => [jest.fn(), { isError: false, error: undefined }]
}))
jest.mock('@Pimcore/modules/execution-engine/hooks/use-execution-engine', () => ({ useExecutionEngine: () => ({ runJob: jest.fn() }) }))
jest.mock('@Pimcore/modules/execution-engine/jobs/download/csv-download-job', () => ({ CsvDownloadJob: jest.fn() }))
jest.mock('@Pimcore/modules/reports/reports-view/context/grid-filter-context', () => ({ useGridFilterContext: () => ({ filters: {} }) }))
jest.mock('@Pimcore/modules/reports/reports-view/reports-view.styles', () => ({ useStyles: () => ({ styles: {} }) }))
jest.mock('@Pimcore/modules/app/error-handler', () => ({ __esModule: true, default: jest.fn(), ApiError: jest.fn() }))
jest.mock('@Pimcore/components/toolbar/toolbar', () => ({ Toolbar: ({ children }: { children: ReactNode }) => <div data-testid="toolbar">{children}</div> }))
jest.mock('@Pimcore/components/flex/flex', () => ({ Flex: ({ children }: { children: ReactNode }) => <div>{children}</div> }))
jest.mock('@Pimcore/components/dropdown/dropdown', () => ({ Dropdown: ({ children }: { children: ReactNode }) => <>{children}</> }))
jest.mock('@Pimcore/components/dropdown-button/dropdown-button', () => ({
  DropdownButton: ({ children, ...props }: { children: ReactNode }) => <button { ...props }>{children}</button>
}))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@Pimcore/components/modal/modal', () => ({ Modal: () => null }))
jest.mock('@Pimcore/components/checkbox/checkbox', () => ({ Checkbox: () => null }))
jest.mock('@Pimcore/components/input/input', () => ({ Input: () => null }))
jest.mock('@Pimcore/modules/reports/components/pagination/pagination', () => ({ Pagination: () => null }))

/* eslint-disable import/first */
import { ReportToolbar } from './report-toolbar'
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
