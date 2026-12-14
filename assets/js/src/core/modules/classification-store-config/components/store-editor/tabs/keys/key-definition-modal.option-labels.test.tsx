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

/**
 * The way into the option-label editor lives inside the definition form, under the options grid
 * the labels belong to, and it is reached from the dialog through the shared options panel.
 */

import React from 'react'
import { StyleProvider } from '@ant-design/cssinjs'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  type ClassificationStoreConfigurationKeyDetail
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import {
  FieldDefinitionSelectFormFields
} from '@Pimcore/modules/field-definitions/dynamic-types/types/data/select/field-definition-select-form-fields'
import { KeyDefinitionModal } from './key-definition-modal'

/** The props the option-label editor was last mounted with. */
let editorProps: Record<string, any> = {}

jest.mock('../shared/option-labels-modal', () => ({
  OptionLabelsModal: (props: any) => {
    editorProps = props

    return props.open === true ? <div data-testid='option-labels-editor' /> : null
  }
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// antd-style ships untranspiled ESM, which jest does not transform
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

// The @sdk/components barrel reaches antd-style's untranspiled ESM, so the AntD controls it wraps
// stand in for it. `Form.Conditional` is the SDK's own addition and is rebuilt on a watch here.
jest.mock('@sdk/components', () => {
  const { Form: AntForm, Input: AntInput, InputNumber, Select, Switch } = jest.requireActual('antd')

  const Conditional = ({ children, condition }: any): any => {
    const form = AntForm.useFormInstance()
    AntForm.useWatch([], form)

    return condition(form.getFieldsValue(true)) === true ? children : null
  }

  const Form: any = AntForm
  Form.Conditional = Conditional

  const FormKitPanel = ({ children }: any): React.JSX.Element => <div>{children}</div>
  const FormKit: any = ({ formProps, children }: any): React.JSX.Element => (
    <AntForm { ...formProps }>{children}</AntForm>
  )
  FormKit.Panel = FormKitPanel

  return {
    Content: ({ children }: any) => <div>{children}</div>,
    Form,
    FormKit,
    Input: AntInput,
    InputNumber,
    Select,
    Switch,
    TextArea: AntInput.TextArea
  }
})

jest.mock('@sdk/utils', () => {
  const { useRef } = jest.requireActual('react')
  let nextId = 0

  return {
    useDebounce: (value: unknown) => useRef(value).current,
    uuid: () => `node-${++nextId}`
  }
})

// The options grid is the form field the labels hang off; a stand-in reports and edits its value.
jest.mock(
  '@Pimcore/modules/field-definitions/dynamic-types/components/field-definition-select-options-grid/field-definition-select-options-grid',
  () => ({
    FieldDefinitionSelectOptionsGrid: ({ value, onChange }: any) => (
      <div>
        <span data-testid='options-json'>{JSON.stringify(value ?? [])}</span>
        <button
          data-testid='add-option'
          onClick={ () => { onChange?.([...(value ?? []), { key: 'Pneumatic', value: 'pneumatic' }]) } }
          type='button'
        />
        <button
          data-testid='drop-first-option'
          onClick={ () => { onChange?.((value ?? []).slice(1)) } }
          type='button'
        />
        <button
          data-testid='rename-first-option'
          onClick={ () => {
            const options = value ?? []
            onChange?.([{ ...options[0], value: `${String(options[0]?.value)}-renamed` }, ...options.slice(1)])
          } }
          type='button'
        />
      </div>
    )
  })
)

jest.mock('@Pimcore/modules/field-definitions/dynamic-types/hooks/use-class-select-options', () => ({
  useClassSelectOptions: () => []
}))

// `confirmLoading` is reported on the button, so what the dialog tells the user about an in-flight
// round can be read in the same place the round is started from.
jest.mock('@Pimcore/components/modal/modal', () => ({
  Modal: ({ children, confirmLoading, okText, onOk }: any) => (
    <div>
      {children}
      <button
        data-confirm-loading={ confirmLoading === true ? 'true' : 'false' }
        onClick={ onOk }
        type='button'
      >
        {okText}
      </button>
    </div>
  )
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => { mockTrackError(error) },
  ApiError: class ApiError extends Error {}
}))

const mockUpdateKey = jest.fn()
const mockUpdateOptionLabels = jest.fn()
/** The order the two writes landed in, which is the agreement this file pins. */
const mockSequence: string[] = []

/**
 * A stand-in for a generated mutation hook that reports in-flight the way the real one does.
 *
 * The dialog's own one-save-at-a-time guard reads `isLoading`, so a hook that answers false
 * throughout cannot tell a guarded dialog from an unguarded one.
 */
const mockUseMutation = (dispatch: jest.Mock): [(arg: any) => Promise<any>, { isLoading: boolean }] => {
  const [isLoading, setIsLoading] = React.useState(false)

  const trigger = async (arg: any): Promise<any> => {
    setIsLoading(true)

    try {
      return await dispatch(arg)
    } finally {
      setIsLoading(false)
    }
  }

  return [trigger, { isLoading }]
}

jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  useClassificationStoreConfigurationKeyUpdateMutation: () => mockUseMutation(mockUpdateKey),
  useClassificationStoreOptionLabelUpdateMutation: () => mockUseMutation(mockUpdateOptionLabels)
}))

jest.mock('@Pimcore/components/modal/form-modal/hooks/use-form-modal', () => ({
  useFormModal: () => ({ confirm: jest.fn() })
}))

const KEY_TYPE = 'select'
const KEY_NAME = 'indication'

const dynamicType = {
  id: KEY_TYPE,
  getDefaultData: () => ({}),
  normalizeFieldDefinition: (fieldDefinition: Record<string, unknown>) => fieldDefinition,
  getFormFields: (context: any) => (
    <FieldDefinitionSelectFormFields
      context={ context }
      id={ KEY_NAME }
      type={ KEY_TYPE }
    />
  )
}

const fieldDefinitionRegistry = {
  hasDynamicType: () => true,
  getDynamicType: () => dynamicType
}

jest.mock('@sdk/app', () => ({
  serviceIds: { 'DynamicTypes/FieldDefinitionRegistry': 'DynamicTypes/FieldDefinitionRegistry' },
  useInjection: () => fieldDefinitionRegistry,
  container: { get: () => fieldDefinitionRegistry }
}))

const STORED_OPTIONS = [
  { key: 'Analogue', value: 'analogue' },
  { key: 'Digital', value: 'digital' }
]

/** What the server resolved for the key, with the label-source flag the editor's column reads. */
const SERVER_OPTIONS = [
  { key: 'Analogue', value: 'analogue', labelLocalized: true },
  { key: 'Digital', value: 'digital', labelLocalized: false }
]

const keyDetail = {
  id: 5187,
  name: KEY_NAME,
  title: 'Indication',
  description: null,
  type: KEY_TYPE,
  options: SERVER_OPTIONS,
  optionsUnavailableReason: null,
  definition: {
    name: KEY_NAME,
    title: 'Indication',
    fieldtype: KEY_TYPE,
    optionsProviderType: 'configure',
    options: STORED_OPTIONS
  }
} as unknown as ClassificationStoreConfigurationKeyDetail

const onSaved = jest.fn()

const renderModal = (detail: ClassificationStoreConfigurationKeyDetail = keyDetail): void => {
  render(
    // AntD's stylesheet carries selectors jsdom cannot parse, so it is collected outside the document.
    <StyleProvider container={ document.createElement('div') }>
      <KeyDefinitionModal
        keyDetail={ detail }
        onClose={ jest.fn() }
        onSaved={ onSaved }
        open
      />
    </StyleProvider>
  )
}

const LOCALIZE = 'classification-store.option-labels.localize-options'

const localizeButton = (): HTMLElement => screen.getByText(LOCALIZE)

/** Whether the first node is rendered ahead of the second, which is what "under the grid" means. */
const before = (first: Node, second: Node): boolean =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

/** A label for the option that exists only in the form, which is what the endpoint refuses. */
const DRAFT_LABEL = { optionValue: 'pneumatic', language: 'en', label: 'Draft label EN' }

/** A label for an option the form holds from the start, so no save can take its value away. */
const STORED_LABEL = { optionValue: 'analogue', language: 'en', label: 'Analogue' }

/** The write of a later editing round, told apart from `DRAFT_LABEL` by its language. */
const LATER_LABEL = { optionValue: 'pneumatic', language: 'de', label: 'Pneumatisch' }

const saveButton = (): HTMLElement => screen.getByRole('button', { name: 'save' })

/**
 * Holds the label write open, and answers with the hand that lands it.
 *
 * The key update has answered by then, so this is the window the dialog used to read as idle in.
 */
const deferLabelWrite = (): (() => void) => {
  let land = (): void => {}
  const landed = new Promise<void>((resolve) => { land = () => { resolve() } })

  mockUpdateOptionLabels.mockImplementation(async () => {
    await landed
    mockSequence.push('option-labels')

    return { data: {} }
  })

  return () => { land() }
}

describe('the way into the option-label editor', () => {
  beforeEach(() => {
    editorProps = {}
    mockSequence.length = 0
    onSaved.mockReset()
    mockTrackError.mockReset()
    mockUpdateKey.mockReset().mockImplementation(async () => {
      mockSequence.push('key-update')

      return { data: {} }
    })
    mockUpdateOptionLabels.mockReset().mockImplementation(async () => {
      mockSequence.push('option-labels')

      return { data: {} }
    })
  })

  it('stands under the options grid and above the default value', () => {
    renderModal()

    const grid = screen.getByTestId('options-json')
    const button = localizeButton()
    // The one default value field a configured list renders; the other source's is conditional out.
    const defaultValue = screen.getByText('default-value')

    expect(before(grid, button)).toBe(true)
    expect(before(button, defaultValue)).toBe(true)
  })

  it('names itself Localize Options and carries no summary row above the form', () => {
    renderModal()

    expect(screen.getByText(LOCALIZE)).toBeInTheDocument()
    expect(screen.queryByText('classification-store.option-labels.edit')).not.toBeInTheDocument()
    expect(screen.queryByText('classification-store.option-labels.option-count')).not.toBeInTheDocument()
  })

  it('opens the editor on the key it is mounted in', () => {
    renderModal()

    expect(screen.queryByTestId('option-labels-editor')).not.toBeInTheDocument()

    fireEvent.click(localizeButton())

    expect(screen.getByTestId('option-labels-editor')).toBeInTheDocument()
    expect(editorProps.keyId).toBe(5187)
    expect(editorProps.keyName).toBe(KEY_NAME)
  })

  it('shows an option added in the form, which the server has never seen', () => {
    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())

    expect(editorProps.options.map((option: any) => option.value))
      .toEqual(['analogue', 'digital', 'pneumatic'])
  })

  it('drops an option taken out of the form, which still has a stored label', () => {
    renderModal()

    fireEvent.click(screen.getByTestId('drop-first-option'))
    fireEvent.click(localizeButton())

    expect(editorProps.options.map((option: any) => option.value)).toEqual(['digital'])
  })

  it('reads the form again on every opening, not once', () => {
    renderModal()

    fireEvent.click(localizeButton())
    expect(editorProps.options).toHaveLength(2)

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())

    expect(editorProps.options).toHaveLength(3)
  })

  // The label-source column would read "Not reported" for every row if the draft pairs were fed raw.
  it('carries the reported label state across for the values the server still knows', () => {
    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())

    expect(editorProps.options.map((option: any) => option.labelLocalized))
      .toEqual([true, false, undefined])
  })

  /**
   * The bug this pins: the editor is shown over the DRAFT option list, and the endpoint checks
   * every submitted value against the key's STORED one. A write issued when the editor is applied
   * names a value the key does not declare yet and is refused with a 422.
   */
  it('writes no label when the editor is applied, and writes it after the key save', async () => {
    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([DRAFT_LABEL]) })

    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()

    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(mockSequence).toEqual(['key-update', 'option-labels'])
    expect(mockUpdateOptionLabels).toHaveBeenCalledWith({
      keyId: 5187,
      classificationStoreOptionLabelsUpdate: { optionLabels: [DRAFT_LABEL] }
    })
    expect(onSaved).toHaveBeenCalled()
  })

  /** Dispatch order is not enough: the value only exists once the key save has been accepted. */
  it('waits for the key save to answer before it writes the labels', async () => {
    let landKeyUpdate = (): void => {}
    const keyUpdateLanded = new Promise<void>((resolve) => { landKeyUpdate = () => { resolve() } })

    mockUpdateKey.mockImplementation(async () => {
      await keyUpdateLanded
      mockSequence.push('key-update')

      return { data: {} }
    })

    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([DRAFT_LABEL]) })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateKey).toHaveBeenCalled() })
    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()

    await act(async () => { landKeyUpdate() })

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(mockSequence).toEqual(['key-update', 'option-labels'])
  })

  it('sends nothing to the label endpoint where the editor was never applied', async () => {
    renderModal()

    fireEvent.click(saveButton())

    await waitFor(() => { expect(onSaved).toHaveBeenCalled() })
    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()
  })

  it('does not write the labels where the key save itself failed', async () => {
    mockUpdateKey.mockResolvedValue({ error: { status: 422 } })
    renderModal()

    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([{ optionValue: 'analogue', language: 'en', label: 'Analogue' }]) })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockTrackError).toHaveBeenCalled() })
    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  /** A half-failed round is reported and kept: the dialog must not read as having saved. */
  it('reports a failed label write and keeps it pending for the next save', async () => {
    mockUpdateOptionLabels.mockResolvedValue({ error: { status: 422 } })
    renderModal()

    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([{ optionValue: 'analogue', language: 'en', label: 'Analogue' }]) })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockTrackError).toHaveBeenCalled() })
    expect(onSaved).not.toHaveBeenCalled()

    mockUpdateOptionLabels.mockResolvedValue({ data: {} })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(2) })
    expect(onSaved).toHaveBeenCalled()
  })

  /** The round's own writes are handed back in, so a reopening does not read as having lost them. */
  it('shows the editor what this round already applied when it is reopened', () => {
    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    expect(editorProps.pending).toEqual([])

    act(() => { editorProps.onApply([DRAFT_LABEL]) })
    fireEvent.click(localizeButton())

    expect(editorProps.pending).toEqual([DRAFT_LABEL])
  })

  it('still writes the label once where the editor was reopened and applied again', async () => {
    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([DRAFT_LABEL]) })

    // reopened and applied again with nothing typed: the editor hands back the same set
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([DRAFT_LABEL]) })

    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()

    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(mockSequence).toEqual(['key-update', 'option-labels'])
    expect(mockUpdateOptionLabels).toHaveBeenCalledWith({
      keyId: 5187,
      classificationStoreOptionLabelsUpdate: { optionLabels: [DRAFT_LABEL] }
    })
  })

  /**
   * The editor is opened over the DRAFT option list and the writes are kept until the key is
   * saved, so the form can take the value a write names away in between. The endpoint refuses
   * such a write, and a refused write is kept pending - with the value gone from the editor,
   * nothing would ever clear it again. The save drops it instead, which the server agrees with:
   * writing the key prunes the stored rows of every value it no longer declares.
   */
  it('sends no label for an option the same save removes, and leaves nothing pending', async () => {
    renderModal()

    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([STORED_LABEL]) })
    // 'analogue' is the first row, so the definition this save publishes no longer declares it
    fireEvent.click(screen.getByTestId('drop-first-option'))
    fireEvent.click(saveButton())

    await waitFor(() => { expect(onSaved).toHaveBeenCalled() })
    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()
    expect(mockTrackError).not.toHaveBeenCalled()
    expect(editorProps.pending).toEqual([])
  })

  it('does not carry the old value where the same save renames the option', async () => {
    renderModal()

    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([STORED_LABEL]) })
    fireEvent.click(screen.getByTestId('rename-first-option'))
    fireEvent.click(saveButton())

    await waitFor(() => { expect(onSaved).toHaveBeenCalled() })
    expect(mockUpdateOptionLabels).not.toHaveBeenCalled()
    expect(editorProps.pending).toEqual([])
  })

  it('still sends the writes whose options the same save keeps', async () => {
    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([STORED_LABEL, DRAFT_LABEL]) })
    fireEvent.click(screen.getByTestId('drop-first-option'))
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(mockUpdateOptionLabels).toHaveBeenCalledWith({
      keyId: 5187,
      classificationStoreOptionLabelsUpdate: { optionLabels: [DRAFT_LABEL] }
    })
    expect(editorProps.pending).toEqual([])
  })

  /** An empty label is the removal of a stored row, and a row of an option that still exists. */
  it('keeps a removal whose option the save still declares', async () => {
    const removal = { optionValue: 'digital', language: 'en', label: '' }

    renderModal()

    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([removal]) })
    // takes 'analogue' away and leaves 'digital', which the removal addresses
    fireEvent.click(screen.getByTestId('drop-first-option'))
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(mockUpdateOptionLabels).toHaveBeenCalledWith({
      keyId: 5187,
      classificationStoreOptionLabelsUpdate: { optionLabels: [removal] }
    })
  })

  /**
   * A definition with no `options` array says nothing about which values exist, so nothing may be
   * read out of that silence: the writes go as they are and the endpoint stays the authority.
   */
  it('sends the pending writes unchanged where the definition declares no option list', async () => {
    renderModal({
      ...keyDetail,
      definition: { name: KEY_NAME, title: 'Indication', fieldtype: KEY_TYPE, optionsProviderType: 'configure' }
    } as unknown as ClassificationStoreConfigurationKeyDetail)

    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([STORED_LABEL]) })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(mockUpdateOptionLabels).toHaveBeenCalledWith({
      keyId: 5187,
      classificationStoreOptionLabelsUpdate: { optionLabels: [STORED_LABEL] }
    })
  })

  /** The round is not over when the key update answers: the labels are still being written. */
  it('starts no second save while the label write is still in flight', async () => {
    const landLabelWrite = deferLabelWrite()

    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([DRAFT_LABEL]) })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })
    expect(saveButton()).toHaveAttribute('data-confirm-loading', 'true')

    fireEvent.click(saveButton())
    fireEvent.click(saveButton())

    expect(mockUpdateKey).toHaveBeenCalledTimes(1)
    expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1)

    await act(async () => { landLabelWrite() })

    await waitFor(() => { expect(onSaved).toHaveBeenCalledTimes(1) })
    expect(saveButton()).toHaveAttribute('data-confirm-loading', 'false')
  })

  /**
   * The editor stays reachable while the labels are on their way, so a newer set can replace the
   * one being written. The older round clears what it sent, not whatever is held when it lands.
   */
  it('does not let an older label write clear what a newer round applied', async () => {
    const landLabelWrite = deferLabelWrite()

    renderModal()

    fireEvent.click(screen.getByTestId('add-option'))
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([DRAFT_LABEL]) })
    fireEvent.click(saveButton())

    await waitFor(() => { expect(mockUpdateOptionLabels).toHaveBeenCalledTimes(1) })

    // reopened and applied again while the first write is still on its way
    fireEvent.click(localizeButton())
    act(() => { editorProps.onApply([LATER_LABEL]) })

    await act(async () => { landLabelWrite() })

    await waitFor(() => { expect(onSaved).toHaveBeenCalled() })
    expect(editorProps.pending).toEqual([LATER_LABEL])
  })

  it('offers nothing for a key type that carries no options', () => {
    renderModal({ ...keyDetail, type: 'input' } as unknown as ClassificationStoreConfigurationKeyDetail)

    expect(screen.queryByText(LOCALIZE)).not.toBeInTheDocument()
  })
})
