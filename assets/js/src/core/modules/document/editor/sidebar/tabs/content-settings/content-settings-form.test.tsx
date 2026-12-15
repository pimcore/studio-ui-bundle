/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */
import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ContentSettingsForm } from './content-settings-form'

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

interface CapturedFormProps {
  initialValues: Record<string, unknown>
  onValuesChange: (changedValues: Record<string, unknown>, allValues: Record<string, unknown>) => void
}

let capturedFormProps: CapturedFormProps
jest.mock('@Pimcore/components/form/form-kit', () => ({
  FormKit: ({ children, formProps }: { children: React.ReactNode, formProps: CapturedFormProps }) => {
    capturedFormProps = formProps
    return <div>{children}</div>
  }
}))

jest.mock('@Pimcore/components/form/form', () => ({
  Form: {
    Item: ({ children, label, name, extra }: { children: React.ReactNode, label: React.ReactNode, name: string, extra?: React.ReactNode }) => (
      <div data-testid={ `item-${name}` }>
        {label}
        {extra}
        {children}
      </div>
    )
  }
}))

jest.mock('@Pimcore/components/input/input', () => ({
  Input: ({ disabled, onChange }: { disabled?: boolean, onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void }) => (
    <input
      data-testid="text-input"
      disabled={ disabled }
      onChange={ onChange }
    />
  )
}))

jest.mock('@Pimcore/components/textarea/textarea', () => ({
  TextArea: ({ disabled, onChange }: { disabled?: boolean, onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void }) => (
    <textarea
      data-testid="text-area"
      disabled={ disabled }
      onChange={ onChange }
    />
  )
}))

interface CapturedSelectProps {
  disabled?: boolean
  options: Array<{ value: string, label: string }>
  optionRender: (option: { value?: string | number, label?: React.ReactNode }) => React.JSX.Element
  labelRender: (option: { value?: string | number, label?: React.ReactNode }) => React.JSX.Element
}

let capturedSelectProps: CapturedSelectProps
jest.mock('@Pimcore/components/select/select', () => ({
  Select: (props: CapturedSelectProps) => {
    capturedSelectProps = props
    return <div data-testid="select" />
  }
}))

jest.mock('@Pimcore/components/sidebar-headline/sidebar-headline', () => ({
  SidebarHeadline: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-headline">{children}</div>
}))

jest.mock('@Pimcore/components/flex/flex', () => ({
  Flex: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}))

jest.mock('@Pimcore/components/flag-icon/flag-icon', () => ({
  FlagIcon: ({ value }: { value: string }) => <span data-testid="flag">{value}</span>
}))

interface CapturedRelationProps {
  disabled?: boolean
  allowedDocumentTypes: string[]
}

let capturedRelationProps: CapturedRelationProps
jest.mock('@Pimcore/components/many-to-one-relation', () => ({
  ManyToOneRelationInput: (props: CapturedRelationProps) => {
    capturedRelationProps = props
    return <div data-testid="many-to-one" />
  }
}))

jest.mock('@sdk/components', () => ({
  Button: ({ children, onClick, loading }: { children: React.ReactNode, onClick: () => void, loading?: boolean }) => (
    <button
      data-loading={ String(loading) }
      onClick={ onClick }
      type="button"
    >{children}</button>
  )
}))

let validLanguages: string[] | undefined
jest.mock('@Pimcore/modules/app/settings/hooks/use-settings', () => ({
  useSettings: () => ({ validLanguages })
}))

jest.mock('@Pimcore/modules/translations/hooks/use-language-lookup', () => ({
  useLanguageLookup: () => ({ getDisplayName: (locale: string) => `name-${locale}` })
}))

interface DraftDocument {
  type: string
  settingsData?: { contentMainDocumentPath?: string | null }
}

let draftDocument: DraftDocument | undefined
let draftProperties: Array<Record<string, unknown>> | null
const mockUpdateSettingsData = jest.fn()
const mockUpdateProperty = jest.fn()
const mockAddProperty = jest.fn()
jest.mock('@Pimcore/modules/document/hooks/use-document-draft', () => ({
  useDocumentDraft: () => ({
    document: draftDocument,
    updateSettingsData: mockUpdateSettingsData,
    updateProperty: mockUpdateProperty,
    addProperty: mockAddProperty,
    properties: draftProperties
  })
}))

const mockDebouncedAutoSave = jest.fn()
jest.mock('@Pimcore/modules/document/actions/save/use-save', () => ({
  useSave: () => ({ debouncedAutoSave: mockDebouncedAutoSave })
}))

let capturedDebounceOptions: Record<string, unknown> = {}
jest.mock('@Pimcore/components/form/hooks/use-debounced-form-change', () => ({
  useDebouncedFormChange: (
    onFormChange: (changedValues: Record<string, unknown>, allValues: Record<string, unknown>) => void,
    options: Record<string, unknown>
  ) => {
    capturedDebounceOptions = options
    return { handleFormChange: onFormChange, flush: jest.fn() }
  }
}))

const mockConfirm = jest.fn()
jest.mock('@Pimcore/components/modal/form-modal/hooks/use-form-modal', () => ({
  useFormModal: () => ({ confirm: mockConfirm })
}))

let mainDocumentError: unknown
const mockChangeMainDocument = jest.fn()
jest.mock('@Pimcore/modules/document/document-api-slice-enhanced', () => ({
  useDocumentPageSnippetChangeMainDocumentMutation: () => [mockChangeMainDocument, { isLoading: false, error: mainDocumentError }]
}))

const mockRefreshElement = jest.fn()
jest.mock('@Pimcore/modules/element/actions/refresh-element/use-element-refresh', () => ({
  useElementRefresh: () => ({ refreshElement: mockRefreshElement })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockTrackError(...args),
  ApiError: class {
    readonly apiError: unknown
    constructor (apiError: unknown) {
      this.apiError = apiError
    }
  }
}))

const initialValues = {
  title: 'Hello',
  description: 'Greetings everyone',
  language: 'en',
  prettyUrl: '',
  contentMainDocument: null
}

const renderForm = (props: Partial<React.ComponentProps<typeof ContentSettingsForm>> = {}): ReturnType<typeof render> => render(
  <ContentSettingsForm
    documentId={ 3 }
    initialValues={ initialValues }
    { ...props }
  />
)

const changeForm = (changedValues: Record<string, unknown>): void => {
  capturedFormProps.onValuesChange(changedValues, { ...initialValues, ...changedValues })
}

describe('ContentSettingsForm', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    draftDocument = { type: 'page', settingsData: {} }
    draftProperties = null
    validLanguages = ['en', 'de']
    mainDocumentError = undefined
    mockChangeMainDocument.mockResolvedValue({ data: { id: 3 } })
  })

  describe('section visibility', () => {
    it('shows every section for a page document', () => {
      renderForm()

      expect(screen.getByTestId('item-title')).toBeInTheDocument()
      expect(screen.getByTestId('item-description')).toBeInTheDocument()
      expect(screen.getByTestId('item-language')).toBeInTheDocument()
      expect(screen.getByTestId('item-prettyUrl')).toBeInTheDocument()
      expect(screen.getByTestId('item-contentMainDocument')).toBeInTheDocument()
    })

    it('shows neither title and description nor the pretty url for a snippet, but keeps the main document', () => {
      draftDocument = { type: 'snippet', settingsData: {} }
      renderForm()

      expect(screen.queryByTestId('item-title')).not.toBeInTheDocument()
      expect(screen.queryByTestId('item-description')).not.toBeInTheDocument()
      expect(screen.queryByTestId('item-prettyUrl')).not.toBeInTheDocument()
      expect(screen.getByTestId('item-contentMainDocument')).toBeInTheDocument()
    })

    it('hides the main document section for other document types unless allowed types are configured', () => {
      draftDocument = { type: 'email', settingsData: {} }
      const { rerender } = renderForm()

      expect(screen.queryByTestId('item-contentMainDocument')).not.toBeInTheDocument()

      rerender(
        <ContentSettingsForm
          allowedContentMainDocumentTypes={ ['snippet'] }
          documentId={ 3 }
          initialValues={ initialValues }
        />
      )
      expect(screen.getByTestId('item-contentMainDocument')).toBeInTheDocument()
      expect(capturedRelationProps.allowedDocumentTypes).toEqual(['snippet'])
    })

    it('enables the title, description and pretty url sections explicitly via props', () => {
      draftDocument = { type: 'email', settingsData: {} }
      renderForm({ enableTitleDescription: true, enablePrettyUrl: true })

      expect(screen.getByTestId('item-title')).toBeInTheDocument()
      expect(screen.getByTestId('item-description')).toBeInTheDocument()
      expect(screen.getByTestId('item-prettyUrl')).toBeInTheDocument()
      // without title/description the language label is plain, with them it is a headline
      expect(within(screen.getByTestId('item-language')).getByTestId('sidebar-headline')).toBeInTheDocument()
    })

    it('renders a plain language label when the title section is hidden', () => {
      draftDocument = { type: 'email', settingsData: {} }
      renderForm()

      expect(within(screen.getByTestId('item-language')).queryByTestId('sidebar-headline')).not.toBeInTheDocument()
      expect(within(screen.getByTestId('item-language')).getByText('language')).toBeInTheDocument()
    })

    it('hides the language section without the properties permission', () => {
      renderForm({ hasPropertiesPermission: false })

      expect(screen.queryByTestId('item-language')).not.toBeInTheDocument()
    })

    it('defaults the allowed main document types to page and snippet', () => {
      renderForm()

      expect(capturedRelationProps.allowedDocumentTypes).toEqual(['page', 'snippet'])
    })

    it('shows the apply button only when a content main document path is set', () => {
      const { rerender } = renderForm()
      expect(screen.queryByText('content-main-document.apply')).not.toBeInTheDocument()

      draftDocument = { type: 'page', settingsData: { contentMainDocumentPath: '/main' } }
      rerender(
        <ContentSettingsForm
          documentId={ 3 }
          initialValues={ initialValues }
        />
      )
      expect(screen.getByText('content-main-document.apply')).toBeInTheDocument()
    })

    it('disables all inputs without the save permission', () => {
      renderForm({ hasSavePermission: false })

      expect(within(screen.getByTestId('item-title')).getByTestId('text-input')).toBeDisabled()
      expect(screen.getByTestId('text-area')).toBeDisabled()
      expect(capturedSelectProps.disabled).toBe(true)
      expect(capturedRelationProps.disabled).toBe(true)
    })
  })

  describe('form changes', () => {
    it('writes settings changes to the draft and schedules an auto save', () => {
      renderForm()

      changeForm({ title: 'New title' })

      expect(mockUpdateSettingsData).toHaveBeenCalledWith({ title: 'New title' })
      expect(mockDebouncedAutoSave).toHaveBeenCalledTimes(1)
    })

    it('ignores changes without the save permission', () => {
      renderForm({ hasSavePermission: false })

      changeForm({ title: 'New title' })

      expect(mockUpdateSettingsData).not.toHaveBeenCalled()
      expect(mockDebouncedAutoSave).not.toHaveBeenCalled()
    })

    it('updates the existing own language property instead of the settings data', () => {
      draftProperties = [
        { key: 'language', type: 'text', data: 'en', inherited: false, inheritable: true, predefinedName: 'Custom', rowId: 'row-1' }
      ]
      renderForm()

      changeForm({ language: 'de' })

      expect(mockUpdateProperty).toHaveBeenCalledWith('language', expect.objectContaining({
        key: 'language',
        data: 'de',
        inherited: false,
        rowId: 'row-1'
      }))
      expect(mockAddProperty).not.toHaveBeenCalled()
      expect(mockUpdateSettingsData).not.toHaveBeenCalled()
      expect(mockDebouncedAutoSave).toHaveBeenCalledTimes(1)
    })

    it('adds a new language property when the document has none of its own', () => {
      draftProperties = [
        { key: 'language', type: 'text', data: 'fr', inherited: true, inheritable: true, predefinedName: 'Custom', rowId: 'row-9' }
      ]
      renderForm()

      changeForm({ language: 'de' })

      expect(mockAddProperty).toHaveBeenCalledWith(expect.objectContaining({
        key: 'language',
        type: 'text',
        data: 'de',
        inherited: false,
        inheritable: true,
        predefinedName: 'Custom'
      }))
      expect(mockUpdateProperty).not.toHaveBeenCalled()
    })

    it('maps a selected content main document to its id and path', () => {
      renderForm()

      changeForm({ contentMainDocument: { id: 42, fullPath: '/main-doc' } })

      expect(mockUpdateSettingsData).toHaveBeenCalledWith({
        contentMainDocumentId: 42,
        contentMainDocumentPath: '/main-doc'
      })
    })

    it('clears the content main document with explicit nulls', () => {
      renderForm()

      changeForm({ contentMainDocument: null })

      expect(mockUpdateSettingsData).toHaveBeenCalledWith({
        contentMainDocumentId: null,
        contentMainDocumentPath: null
      })
    })

    it('debounces with the document tag and fires language and main document immediately', () => {
      renderForm()

      expect(capturedDebounceOptions).toEqual(expect.objectContaining({
        delay: 500,
        immediateFields: ['language', 'contentMainDocument'],
        tag: 'document-3'
      }))
    })
  })

  describe('character counters', () => {
    it('starts with the length of the initial values and follows typing', () => {
      renderForm()

      const titleItem = screen.getByTestId('item-title')
      expect(within(titleItem).getByText('(5)')).toBeInTheDocument()

      fireEvent.change(within(titleItem).getByTestId('text-input'), { target: { value: 'Hi' } })
      expect(within(titleItem).getByText('(2)')).toBeInTheDocument()

      const descriptionItem = screen.getByTestId('item-description')
      expect(within(descriptionItem).getByText('(18)')).toBeInTheDocument()

      fireEvent.change(screen.getByTestId('text-area'), { target: { value: 'Short' } })
      expect(within(descriptionItem).getByText('(5)')).toBeInTheDocument()
    })
  })

  describe('apply main document', () => {
    beforeEach(() => {
      draftDocument = { type: 'page', settingsData: { contentMainDocumentPath: '/main' } }
    })

    it('asks for confirmation and reloads the document after a successful change', async () => {
      renderForm()

      fireEvent.click(screen.getByText('content-main-document.apply'))

      expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({
        title: 'content-main-document.apply-warning-title',
        content: 'content-main-document.apply-warning-message'
      }))

      const { onOk } = mockConfirm.mock.calls[0][0] as { onOk: () => Promise<void> }
      await onOk()

      expect(mockChangeMainDocument).toHaveBeenCalledWith({
        id: 3,
        changeMainDocument: { mainDocumentPath: '/main' }
      })
      expect(mockRefreshElement).toHaveBeenCalledWith(3)
    })

    it('does not reload the document when the change fails', async () => {
      mockChangeMainDocument.mockResolvedValue({})
      renderForm()

      fireEvent.click(screen.getByText('content-main-document.apply'))
      const { onOk } = mockConfirm.mock.calls[0][0] as { onOk: () => Promise<void> }
      await onOk()

      expect(mockRefreshElement).not.toHaveBeenCalled()
    })

    it('tracks an api error from the change mutation', () => {
      mainDocumentError = { status: 500 }
      renderForm()

      expect(mockTrackError).toHaveBeenCalledTimes(1)
      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ apiError: { status: 500 } }))
    })
  })

  describe('language options', () => {
    it('offers none plus every valid language with its display name', () => {
      renderForm()

      expect(capturedSelectProps.options).toEqual([
        { value: '', label: 'none' },
        { value: 'en', label: 'name-en' },
        { value: 'de', label: 'name-de' }
      ])
    })

    it('offers only none when no valid languages are configured', () => {
      validLanguages = undefined
      renderForm()

      expect(capturedSelectProps.options).toEqual([{ value: '', label: 'none' }])
    })

    it('renders a flag next to a concrete language but none for the empty option', () => {
      renderForm()

      const option = within(render(capturedSelectProps.optionRender({ value: 'de', label: 'name-de' })).container)
      expect(option.getByTestId('flag')).toHaveTextContent('de')
      expect(option.getByText('name-de')).toBeInTheDocument()

      const emptyOption = within(render(capturedSelectProps.labelRender({ value: '', label: 'none' })).container)
      expect(emptyOption.queryByTestId('flag')).not.toBeInTheDocument()
      expect(emptyOption.getByText('none')).toBeInTheDocument()
    })
  })
})
