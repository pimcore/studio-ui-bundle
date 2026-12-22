/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type Context } from 'react'
import { render, screen } from '@testing-library/react'
import { ReportConfiguration } from './report-configuration'

const mockUpdateFormData = jest.fn()
let mockOnValuesChange: ((changed: unknown, all: any) => void) | undefined
let mockIsDirty = false
let mockGeneralSettingsRenders = 0
const mockPortalTargets: string[] = []

jest.mock('@Pimcore/modules/reports/custom-reports-api-slice-enhanced', () => ({
  useCustomReportsReportQuery: () => ({ isLoading: false, isFetching: false, data: {}, refetch: jest.fn() })
}))
jest.mock('@Pimcore/modules/reports/reports-editor/hooks/use-report-form-state', () => ({
  useReportFormState: () => ({
    initializeForm: jest.fn(),
    currentData: { name: 'r', dataSourceConfig: { type: 'custom', editorState: { a: 1 }, list: [1, 2] } },
    isDirty: mockIsDirty,
    updateFormData: mockUpdateFormData,
    markFormSaved: jest.fn()
  })
}))
jest.mock('@Pimcore/modules/reports/reports-editor/hooks/use-report-actions', () => ({
  useReportActions: () => ({ updateReport: jest.fn() })
}))
jest.mock('@Pimcore/modules/reports/reports-editor/reports-editor', () => {
  const { createContext } = jest.requireActual('react')

  return {
    REFETCH_BTN_PORTAL_ID: 'refetch',
    SAVE_BTN_PORTAL_ID: 'save',
    ActiveReportTabContext: createContext('other')
  }
})
jest.mock('@Pimcore/modules/reports/utils/reports-loader', () => ({ loadReportsMenuItems: jest.fn() }))
jest.mock('@Pimcore/modules/reports/components/refetch/refetch', () => ({ Refetch: () => null }))
jest.mock('@Pimcore/components/button/button', () => ({ Button: () => null }))
jest.mock('@Pimcore/components/portal/portal', () => ({
  Portal: ({ targetId }: { targetId: string }) => {
    mockPortalTargets.push(targetId)

    return null
  }
}))
jest.mock('@Pimcore/components/content/content', () => ({ Content: ({ children }: any) => <div>{children}</div> }))
jest.mock('@Pimcore/components/form/form-kit', () => ({
  FormKit: ({ children, formProps }: any) => {
    mockOnValuesChange = formProps.onValuesChange

    return <div>{children}</div>
  }
}))
jest.mock('@Pimcore/components/form/form', () => ({ Form: { useForm: () => [{}] } }))
jest.mock('./components/general-settings/general-settings', () => ({
  GeneralSettings: () => {
    mockGeneralSettingsRenders++

    return <div data-testid="general-settings" />
  }
}))
jest.mock('./components/permissions/permissions', () => ({
  Permissions: () => <div data-testid="permissions" />
}))
jest.mock('./components/source-definition/source-definition', () => ({ SourceDefinition: () => <div data-testid="source" /> }))
jest.mock('./components/adapter-configuration/adapter-configuration', () => ({ AdapterConfiguration: () => <div data-testid="adapter" /> }))

const order = (): string[] => screen.getAllByTestId(/^(general-settings|source|adapter|permissions)$/).map(el => el.dataset.testid ?? '')

const { ActiveReportTabContext } = jest.requireMock<{ ActiveReportTabContext: Context<string | undefined> }>('@Pimcore/modules/reports/reports-editor/reports-editor')

const report = { id: 'r' } as any

beforeEach(() => {
  mockIsDirty = false
  mockGeneralSettingsRenders = 0
  mockPortalTargets.length = 0
})

describe('ReportConfiguration layout', () => {
  const renderConfiguration = (): void => {
    render(
      <ReportConfiguration
        onModifiedChange={ jest.fn() }
        report={ report }
      />
    )
  }

  it('renders General Settings, the source definition, the adapter configuration and Permissions in this order', () => {
    renderConfiguration()

    expect(order()).toEqual(['general-settings', 'source', 'adapter', 'permissions'])
  })

  it('keeps data source state without a form field when the form values change', () => {
    renderConfiguration()

    mockOnValuesChange?.({}, { displayName: 'New', dataSourceConfig: { type: 'custom', list: [3] } })

    expect(mockUpdateFormData).toHaveBeenCalledWith({
      displayName: 'New',
      dataSourceConfig: { type: 'custom', editorState: { a: 1 }, list: [3] }
    })
  })

  it('applies a cleared data source field while keeping state without a form field', () => {
    renderConfiguration()

    mockOnValuesChange?.({}, { dataSourceConfig: { type: 'custom', list: undefined } })

    expect(mockUpdateFormData).toHaveBeenCalledWith({
      dataSourceConfig: { type: 'custom', editorState: { a: 1 }, list: undefined }
    })
  })
})

describe('ReportConfiguration rendering', () => {
  it('reports its modified state to the editor', () => {
    const onModifiedChange = jest.fn()
    mockIsDirty = true

    render(
      <ReportConfiguration
        onModifiedChange={ onModifiedChange }
        report={ report }
      />
    )

    expect(onModifiedChange).toHaveBeenCalledWith('r', true)
  })

  // pimcore/platform-version#884: a change in another tab re-renders the editor with the same props.
  it('does not render again when the editor renders with the same props', () => {
    const onModifiedChange = jest.fn()
    const { rerender } = render(
      <ReportConfiguration
        onModifiedChange={ onModifiedChange }
        report={ report }
      />
    )
    const renders = mockGeneralSettingsRenders

    rerender(
      <ReportConfiguration
        onModifiedChange={ onModifiedChange }
        report={ report }
      />
    )

    expect(mockGeneralSettingsRenders).toBe(renders)
  })

  // pimcore/platform-version#884: switching tabs renders the toolbar buttons only, not the whole form.
  it('renders only the toolbar buttons when the active tab changes', () => {
    const onModifiedChange = jest.fn()
    const renderWithActiveTab = (activeTab: string): React.JSX.Element => (
      <ActiveReportTabContext.Provider value={ activeTab }>
        <ReportConfiguration
          onModifiedChange={ onModifiedChange }
          report={ report }
        />
      </ActiveReportTabContext.Provider>
    )

    const { rerender } = render(renderWithActiveTab('other'))
    const renders = mockGeneralSettingsRenders

    expect(mockPortalTargets).toEqual([])

    rerender(renderWithActiveTab('r'))

    expect(mockGeneralSettingsRenders).toBe(renders)
    expect(mockPortalTargets).toEqual(['refetch', 'save'])
  })
})
