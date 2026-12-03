/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * The way into the option-label editor lives inside the definition form, under the options grid
 * the labels belong to, and it is reached from the dialog through the shared options panel.
 */

import React from 'react'
import { StyleProvider } from '@ant-design/cssinjs'
import { fireEvent, render, screen } from '@testing-library/react'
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
      </div>
    )
  })
)

jest.mock('@Pimcore/modules/field-definitions/dynamic-types/hooks/use-class-select-options', () => ({
  useClassSelectOptions: () => []
}))

jest.mock('@Pimcore/components/modal/modal', () => ({
  Modal: ({ children }: any) => <div>{children}</div>
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  ApiError: class ApiError extends Error {}
}))

jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  useClassificationStoreConfigurationKeyUpdateMutation: () => [jest.fn(), { isLoading: false }]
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

const renderModal = (detail: ClassificationStoreConfigurationKeyDetail = keyDetail): void => {
  render(
    // AntD's stylesheet carries selectors jsdom cannot parse, so it is collected outside the document.
    <StyleProvider container={ document.createElement('div') }>
      <KeyDefinitionModal
        keyDetail={ detail }
        onClose={ jest.fn() }
        onSaved={ jest.fn() }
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

describe('the way into the option-label editor', () => {
  beforeEach(() => { editorProps = {} })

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

  it('offers nothing for a key type that carries no options', () => {
    renderModal({ ...keyDetail, type: 'input' } as unknown as ClassificationStoreConfigurationKeyDetail)

    expect(screen.queryByText(LOCALIZE)).not.toBeInTheDocument()
  })
})
