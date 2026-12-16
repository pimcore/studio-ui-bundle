/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Form } from 'antd'
import { DataObjectContext } from '@Pimcore/modules/data-object/data-object-provider'
import { LanguageComparisonModal } from './language-comparison-modal'

// ---- editor context --------------------------------------------------------------------------
const mockEditFormValues = { title: { de: 'Hallo', en: 'Hello' } }
const mockUpdateModified = jest.fn()
const mockUpdateDraft = jest.fn(async () => {})
jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/edit-form-provider/edit-form-provider', () => ({
  useEditFormContext: () => ({
    form: { getFieldsValue: () => JSON.parse(JSON.stringify(mockEditFormValues)) },
    updateModifiedDataObjectAttributes: mockUpdateModified,
    updateDraft: mockUpdateDraft
  })
}))
jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/inheritance-state-provider/use-inheritance-state', () => ({
  useInheritanceState: () => ({ getInheritanceState: () => undefined })
}))
jest.mock('@Pimcore/modules/data-object/editor/toolbar/context-menu/provider/use-layout-selection', () => ({
  useLayoutSelection: () => ({ currentLayout: null })
}))
jest.mock('@Pimcore/components/language-selection/provider/use-language-selection', () => ({
  useLanguageSelection: () => ({ currentLanguage: 'de' })
}))

// Like the real (memoized) hook, the stand-in returns a stable user between renders.
let mockUser: { contentLanguages: string[] }
jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => mockUser
}))

let mockPermissions: Record<string, unknown>
jest.mock('@Pimcore/modules/data-object/hooks/use-data-object-draft', () => ({
  useDataObjectDraft: () => ({ dataObject: { permissions: mockPermissions }, isLoading: false })
}))

// Like an RTK query result, the layout keeps its identity between renders.
const mockLayout = { layout: true }
let mockLayoutError: unknown
const mockUseLayout = jest.fn((_args: unknown, _options: unknown) => ({ data: mockLayout, isLoading: false, error: mockLayoutError }))
jest.mock('@Pimcore/modules/data-object/data-object-api-slice-enhanced', () => ({
  useDataObjectGetLayoutByIdQuery: (args: unknown, options: unknown) => mockUseLayout(args, options)
}))

jest.mock('@Pimcore/app/depency-injection', () => ({ useInjection: () => ({}) }))

// ---- comparison helpers (own suites) ---------------------------------------------------------
let mockDescriptors: unknown[]
jest.mock('./helpers/process-layout-data', () => ({
  processLayoutData: async () => mockDescriptors
}))
const mockApplyToEditForm = jest.fn()
jest.mock('./helpers/prepare-comparison-values', () => ({
  prepareComparisonValues: () => ({}),
  applyComparisonValues: () => {},
  applyChangedValuesToEditForm: (args: unknown) => mockApplyToEditForm(args)
}))

// The columns render the localized field editors; a single input writing through the dialog's form stands in.
jest.mock('./language-comparison-content', () => ({
  LanguageComparisonContent: ({ locales, isAllowedToEdit }: { locales: Array<string | null>, isAllowedToEdit: boolean }) => (
    <div>
      <span>locales: {locales.map(String).join(',')}</span>
      <span>editable: {String(isAllowedToEdit)}</span>
      <Form.Item name={ ['title', 'de'] }>
        <input aria-label="title de" />
      </Form.Item>
    </div>
  )
}))

jest.mock('@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control', () => ({
  PermissionBasedLanguageSelectionControl: ({ value }: { value: string | null }) => <span>column {String(value)}</span>
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  },
  GeneralError: class GeneralError extends Error {}
}))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@sdk/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)
jest.mock('@sdk/components', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkComponentsMock)

// ---- host ------------------------------------------------------------------------------------
const dataObjectContext = { id: 31 }
let mockSetOpen: (open: boolean) => void
const mockOnClose = jest.fn()
const Host = ({ initiallyOpen = true }: { initiallyOpen?: boolean }): React.JSX.Element => {
  const [open, setOpen] = useState(initiallyOpen)
  mockSetOpen = setOpen
  return (
    <DataObjectContext.Provider value={ dataObjectContext }>
      <LanguageComparisonModal
        onClose={ () => { mockOnClose(); setOpen(false) } }
        open={ open }
      />
    </DataObjectContext.Provider>
  )
}

const applyButton = (): HTMLElement => screen.getByRole('button', { name: 'language-comparison-view.apply-changes' })

const typeTitle = async (value: string): Promise<void> => {
  fireEvent.change(await screen.findByLabelText('title de'), { target: { value } })
}

describe('LanguageComparisonModal', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUser = { contentLanguages: ['de', 'en', 'fr'] }
    mockPermissions = { save: true, localizedView: 'de,fr', localizedEdit: 'de' }
    mockDescriptors = [{ fieldData: { name: 'title' } }]
    mockLayoutError = undefined
  })

  it('loads the layout of the object in the current layout only while open', () => {
    render(<Host initiallyOpen={ false } />)

    expect(mockUseLayout).toHaveBeenLastCalledWith({ id: 31, layoutId: undefined }, { skip: true })
    act(() => { mockSetOpen(true) })
    expect(mockUseLayout).toHaveBeenLastCalledWith({ id: 31, layoutId: undefined }, { skip: false })
  })

  it('compares the current language with the first other viewable content language', async () => {
    render(<Host />)

    expect(await screen.findByText('locales: de,fr')).toBeInTheDocument()
  })

  it('leaves the second column empty when no other language is viewable', async () => {
    mockPermissions = { save: true, localizedView: 'de' }
    render(<Host />)

    expect(await screen.findByText('locales: de,null')).toBeInTheDocument()
  })

  it('says so when the object has no localized fields', async () => {
    mockDescriptors = []
    render(<Host />)

    expect(await screen.findByText('language-comparison-view.no-localized-fields')).toBeInTheDocument()
  })

  it('reports a failed layout request', async () => {
    mockLayoutError = { status: 500 }
    render(<Host />)

    await waitFor(() => { expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: { status: 500 } })) })
  })

  it('starts from the editor values with nothing to apply', async () => {
    render(<Host />)

    expect(await screen.findByLabelText('title de')).toHaveValue('Hallo')
    expect(applyButton()).toBeDisabled()
  })

  it('applies a change to the editor form and the draft, then closes', async () => {
    render(<Host />)
    await typeTitle('Servus')

    fireEvent.click(applyButton())

    expect(mockApplyToEditForm).toHaveBeenCalledWith(expect.objectContaining({
      changedValues: { title: { de: 'Servus', en: 'Hello' } },
      locales: ['de', 'fr']
    }))
    expect(mockUpdateModified).toHaveBeenCalledWith({ title: { de: 'Servus', en: 'Hello' } }, { isInherited: expect.any(Function) })
    expect(mockUpdateDraft).toHaveBeenCalled()
    expect(mockOnClose).toHaveBeenCalledTimes(1)
  })

  it('does not let a user without save permission apply', async () => {
    mockPermissions = { save: false, localizedView: 'de,fr' }
    render(<Host />)
    await typeTitle('Servus')

    expect(screen.getByText('editable: false')).toBeInTheDocument()
    expect(applyButton()).toBeDisabled()
  })

  // Characterization of a defect: the dialog stays mounted while closed and only clears its
  // collected changes after Apply. Changes discarded with Cancel are therefore still pending
  // after reopening - Apply is enabled although nothing was typed, and writes the old edit.
  it('still applies an edit that was discarded with cancel, after reopening', async () => {
    render(<Host />)
    await typeTitle('Discarded')
    act(() => { mockSetOpen(false) })

    act(() => { mockSetOpen(true) })

    expect(await screen.findByLabelText('title de')).toHaveValue('Hallo')
    expect(applyButton()).toBeEnabled()

    fireEvent.click(applyButton())

    expect(mockApplyToEditForm).toHaveBeenCalledWith(expect.objectContaining({
      changedValues: { title: { de: 'Discarded', en: 'Hello' } }
    }))
  })
})
