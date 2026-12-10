/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// antd-style ships untranspiled ESM, which jest does not transform
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/modules/ant-design/hooks/use-css-component-hash', () => ({
  useCssComponentHash: () => ''
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const named = options?.name ?? options?.language
      return named !== undefined ? `${key}:${String(named)}` : key
    }
  }),
  initReactI18next: { type: '3rdParty', init: () => {} }
}))

// icons resolve through the dependency injection container, which is not set up here
jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: () => <span />
}))

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({ getDynamicType: () => undefined })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => { mockTrackError(error) },
  ApiError: class ApiError extends Error {}
}))

const mockSuccess = jest.fn()
jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ success: mockSuccess })
}))

const mockConfirm = jest.fn()
jest.mock('@Pimcore/components/modal/form-modal/hooks/use-form-modal', () => ({
  useFormModal: () => ({ confirm: mockConfirm })
}))

// The installation of this test configures these three; the endpoints accept any other.
jest.mock('@Pimcore/modules/classification-store-config/hooks/use-configured-languages', () => ({
  useConfiguredLanguages: () => ({ languages: ['en', 'de', 'fr'], defaultLanguage: 'en' })
}))

// Every locale the installation knows of. `es_MX` is one it has NOT configured above, which is
// what the picker still has to offer: the endpoint stores a label in it either way.
jest.mock('@Pimcore/modules/translations/hooks/use-language-lookup', () => ({
  useLanguageLookup: () => ({
    lookupMap: { en: 'English', de: 'German', fr: 'French', es_MX: 'Spanish (Mexico)' },
    isLoading: false,
    getDisplayName: (locale: string) => locale
  })
}))

// The real picker is antd's; a native select is the same contract and is readable from a test.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, value, onChange, placeholder, ...rest }: any) => (
    <select
      aria-label={ rest['aria-label'] }
      onChange={ (event) => { onChange(event.target.value) } }
      value={ value ?? '' }
    >
      <option value="">{placeholder}</option>
      {(options ?? []).map((option: any) => (
        <option
          key={ option.value }
          value={ option.value }
        >
          {option.label}
        </option>
      ))}
    </select>
  )
}))

// The module under test injects its endpoints into the shared api on import.
jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  api: { injectEndpoints: () => ({}) }
}))

const mockUpdate = jest.fn()
let mockCollection: {
  /** What the hook answers for the key asked for; the dialog seeds from this and never from `data`. */
  currentData?: { keyId: number, authorsOwnOptions: boolean, optionLabels: unknown[] }
  data?: { keyId: number, authorsOwnOptions: boolean, optionLabels: unknown[] }
  isFetching: boolean
  isError: boolean
}
jest.mock('./option-labels', () => ({
  ...jest.requireActual('./option-labels'),
  useClassificationStoreOptionLabelCollectionQuery: () => mockCollection,
  useClassificationStoreOptionLabelUpdateMutation: () => [mockUpdate, { isLoading: false }]
}))

jest.mock('@Pimcore/components/modal/modal', () => ({
  Modal: (props: any) => props.open === true
    ? (
      <div role="dialog">
        {props.children}
        { props.footer !== null && (
          <button
            onClick={ props.onOk }
            type="button"
          >
            ok
          </button>
        ) }
      </div>
      )
    : null
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen, waitFor } from '@testing-library/react'
// eslint-disable-next-line import/first
import userEvent from '@testing-library/user-event'
// eslint-disable-next-line import/first
import { OptionLabelsModal } from './option-labels-modal'

jest.setTimeout(30000)

const STEEL = 'stainless_steel'
const ANALOGUE = 'analogue'
const LABEL_DE = 'classification-store.option-labels.label-in-language:de'
const LABEL_EN = 'classification-store.option-labels.label-in-language:en'
const NOT_AUTHORED = 'classification-store.option-labels.not-authored-hint'

const OPTIONS = [
  { key: 'Stainless steel', value: STEEL, labelLocalized: true },
  { key: 'Analogue', value: ANALOGUE, labelLocalized: false }
]

const answered = (
  optionLabels: Array<{ optionValue: string, language: string, label: string | null }>,
  authorsOwnOptions = true
): void => {
  const answer = { keyId: 7, authorsOwnOptions, optionLabels }

  mockCollection = {
    currentData: answer,
    data: answer,
    isFetching: false,
    isError: false
  }
}

const renderModal = (options: unknown = OPTIONS): ReturnType<typeof render> => render(
  <OptionLabelsModal
    keyId={ 7 }
    keyName="material"
    onCancel={ jest.fn() }
    open
    options={ options as never }
    unavailableReason={ undefined }
  />
)

const clickOk = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(screen.getByRole('button', { name: 'ok' }))
}

const writesOfLastSave = (): Array<Record<string, string>> =>
  mockUpdate.mock.calls[mockUpdate.mock.calls.length - 1][0]
    .classificationStoreOptionLabelsUpdate.optionLabels

beforeEach(() => {
  mockUpdate.mockReset().mockResolvedValue({
    data: { keyId: 7, authorsOwnOptions: true, optionLabels: [] }
  })
  mockTrackError.mockClear()
  mockSuccess.mockClear()
  mockConfirm.mockClear()
  answered([{ optionValue: STEEL, language: 'de', label: 'Edelstahl' }])
})

describe('the option labels editor', () => {
  it('offers a label per option in the language being edited, seeded from what is stored', () => {
    renderModal()

    expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_DE} ${STEEL}`).value).toBe('Edelstahl')
    expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_DE} ${ANALOGUE}`).value).toBe('')
  })

  /** The three states the read-only panel showed are still the key's answer about its options. */
  it('still says where each shown label came from', () => {
    renderModal()

    expect(screen.getByText('classification-store.option-labels.state-localized')).toBeInTheDocument()
    expect(screen.getByText('classification-store.option-labels.state-fallback')).toBeInTheDocument()
  })

  it('sends only the labels that changed', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.type(screen.getByLabelText(`${LABEL_DE} ${ANALOGUE}`), 'Analog')
    await clickOk(user)

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(writesOfLastSave()).toEqual([
      { optionValue: ANALOGUE, language: 'de', label: 'Analog' }
    ])
    expect(mockSuccess).toHaveBeenCalled()
  })

  it('clears a label by naming it empty rather than by a delete of its own', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.clear(screen.getByLabelText(`${LABEL_DE} ${STEEL}`))
    await clickOk(user)

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(writesOfLastSave()).toEqual([{ optionValue: STEEL, language: 'de', label: '' }])
  })

  it('accepts and saves a language the installation has not configured', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.selectOptions(
      screen.getByLabelText('classification-store.option-labels.language-to-add'),
      'es_MX'
    )
    await user.click(screen.getByRole('button', { name: 'classification-store.option-labels.add-language' }))
    await user.type(
      screen.getByLabelText('classification-store.option-labels.label-in-language:es_MX ' + STEEL),
      'Acero inoxidable'
    )
    await clickOk(user)

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(writesOfLastSave()).toEqual([
      { optionValue: STEEL, language: 'es_MX', label: 'Acero inoxidable' }
    ])
  })

  /**
   * Opening on a language that stores nothing must not propose removing what another language
   * stores, so the editor opens on the stored ones.
   */
  it('opens on the languages the key stores a label in', () => {
    answered([
      { optionValue: STEEL, language: 'de', label: 'Edelstahl' },
      { optionValue: STEEL, language: 'en', label: 'Stainless steel' }
    ])
    renderModal()

    expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_DE} ${STEEL}`).value).toBe('Edelstahl')
  })

  it('falls back to the default language where the key stores nothing yet', () => {
    answered([])
    renderModal()

    expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_EN} ${STEEL}`).value).toBe('')
  })

  /**
   * The gate the server reports: a provider-backed or locale-backed list belongs to whoever fills
   * it, so the dialog shows the state and offers neither an input nor a save.
   */
  it('offers no authoring for a key that does not author its own options', () => {
    answered([], false)
    renderModal()

    expect(screen.getByText(NOT_AUTHORED)).toBeInTheDocument()
    expect(screen.queryByLabelText(`${LABEL_EN} ${STEEL}`)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('classification-store.option-labels.language-to-add')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ok' })).not.toBeInTheDocument()
  })

  it('offers no authoring where the key publishes no vocabulary to label', () => {
    renderModal(null)

    expect(screen.queryByRole('button', { name: 'ok' })).not.toBeInTheDocument()
  })
})
