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

// The editor must not reach the endpoint at all any more; this stays wired so the test can say so.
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
        <button
          onClick={ props.onCancel }
          type="button"
        >
          cancel
        </button>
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

/** What a previous round of this same editing session applied and nobody has saved yet. */
type Pending = Array<{ optionValue: string, language: string, label: string }>

const renderModal = (
  options: unknown = OPTIONS,
  pending: Pending = []
): ReturnType<typeof render> => render(
  <OptionLabelsModal
    keyId={ 7 }
    keyName="material"
    onApply={ mockApply }
    onCancel={ mockCancel }
    open
    options={ options as never }
    pending={ pending }
    unavailableReason={ undefined }
  />
)

const mockApply = jest.fn()
const mockCancel = jest.fn()

const clickOk = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(screen.getByRole('button', { name: 'ok' }))
}

const writesOfLastApply = (): Array<Record<string, string>> =>
  mockApply.mock.calls[mockApply.mock.calls.length - 1][0]

beforeEach(() => {
  mockUpdate.mockReset()
  mockApply.mockReset()
  mockCancel.mockReset()
  mockTrackError.mockClear()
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

  it('hands over only the labels that changed, and writes nothing itself', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.type(screen.getByLabelText(`${LABEL_DE} ${ANALOGUE}`), 'Analog')
    await clickOk(user)

    await waitFor(() => { expect(mockApply).toHaveBeenCalled() })
    expect(writesOfLastApply()).toEqual([
      { optionValue: ANALOGUE, language: 'de', label: 'Analog' }
    ])
    // The key definition dialog owns the save; the endpoint refuses a value the key does not
    // declare yet, which is exactly what this editor is shown over.
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(mockCancel).toHaveBeenCalled()
  })

  it('clears a label by naming it empty rather than by a delete of its own', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.clear(screen.getByLabelText(`${LABEL_DE} ${STEEL}`))
    await clickOk(user)

    await waitFor(() => { expect(mockApply).toHaveBeenCalled() })
    expect(writesOfLastApply()).toEqual([{ optionValue: STEEL, language: 'de', label: '' }])
  })

  it('accepts a language the installation has not configured', async () => {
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

    await waitFor(() => { expect(mockApply).toHaveBeenCalled() })
    expect(writesOfLastApply()).toEqual([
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
  /**
   * Reopened inside the same editing round, the editor is shown the writes it has already handed
   * over. The server still answers without them - they are saved with the key - so seeding from
   * that answer alone showed them as lost and the next apply dropped them.
   */
  describe('reopened before the key has been saved', () => {
    const APPLIED = [{ optionValue: ANALOGUE, language: 'de', label: 'Analog' }]

    it('shows the label this round already applied', () => {
      renderModal(OPTIONS, APPLIED)

      expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_DE} ${ANALOGUE}`).value).toBe('Analog')
      // the stored one is still there underneath it
      expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_DE} ${STEEL}`).value).toBe('Edelstahl')
    })

    it('hands the same writes back when nothing was typed this time', async () => {
      const user = userEvent.setup({ delay: null })
      renderModal(OPTIONS, APPLIED)

      await clickOk(user)

      await waitFor(() => { expect(mockApply).toHaveBeenCalled() })
      expect(writesOfLastApply()).toEqual(APPLIED)
    })

    it('does not ask to discard where nothing was typed this time', async () => {
      const user = userEvent.setup({ delay: null })
      renderModal(OPTIONS, APPLIED)

      await user.click(screen.getByRole('button', { name: 'cancel' }))

      expect(mockConfirm).not.toHaveBeenCalled()
      expect(mockCancel).toHaveBeenCalled()
    })

    it('still asks to discard an edit made on top of what was applied', async () => {
      const user = userEvent.setup({ delay: null })
      renderModal(OPTIONS, APPLIED)

      await user.type(screen.getByLabelText(`${LABEL_DE} ${ANALOGUE}`), 'ue')
      await user.click(screen.getByRole('button', { name: 'cancel' }))

      expect(mockConfirm).toHaveBeenCalled()
      expect(mockCancel).not.toHaveBeenCalled()
    })

    /** A language nothing is stored in yet exists only in the pending set, and must be offered. */
    it('offers a language only the applied writes carry', () => {
      renderModal(OPTIONS, [{ optionValue: STEEL, language: 'cs', label: 'Nerez' }])

      expect(screen.getByLabelText<HTMLInputElement>(
        `classification-store.option-labels.label-in-language:cs ${STEEL}`
      ).value).toBe('Nerez')
    })

    /**
     * A clearing is a write against the STORED row, so the reopened editor must show the label
     * gone and name it empty again - the baseline hides it, the handed-over writes still remove it.
     */
    it('keeps a label this round cleared gone, and names it empty again', async () => {
      const user = userEvent.setup({ delay: null })
      const cleared = [{ optionValue: STEEL, language: 'de', label: '' }]

      answered([
        { optionValue: STEEL, language: 'de', label: 'Edelstahl' },
        { optionValue: STEEL, language: 'en', label: 'Stainless steel' }
      ])
      renderModal(OPTIONS, cleared)

      // German stores nothing any more, so it is no longer one of the key's languages
      expect(screen.queryByLabelText(`${LABEL_DE} ${STEEL}`)).not.toBeInTheDocument()
      expect(screen.getByLabelText<HTMLInputElement>(`${LABEL_EN} ${STEEL}`).value).toBe('Stainless steel')

      await clickOk(user)

      await waitFor(() => { expect(mockApply).toHaveBeenCalled() })
      expect(writesOfLastApply()).toEqual(cleared)
    })
  })

  it('offers no authoring for a key that does not author its own options', () => {
    answered([], false)
    renderModal()

    expect(screen.getByText(NOT_AUTHORED)).toBeInTheDocument()
    expect(screen.queryByLabelText(`${LABEL_EN} ${STEEL}`)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('classification-store.option-labels.language-to-add')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ok' })).not.toBeInTheDocument()
  })

  /** Nothing has been written yet when the editor closes, so the draft is all there is to lose. */
  it('still asks before dropping an edit that has not been applied', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.type(screen.getByLabelText(`${LABEL_DE} ${ANALOGUE}`), 'Analog')
    await user.click(screen.getByRole('button', { name: 'cancel' }))

    expect(mockConfirm).toHaveBeenCalled()
    expect(mockApply).not.toHaveBeenCalled()
    expect(mockCancel).not.toHaveBeenCalled()
  })

  it('closes straight away where nothing was edited', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.click(screen.getByRole('button', { name: 'cancel' }))

    expect(mockConfirm).not.toHaveBeenCalled()
    expect(mockCancel).toHaveBeenCalled()
  })

  it('offers no authoring where the key publishes no vocabulary to label', () => {
    renderModal(null)

    expect(screen.queryByRole('button', { name: 'ok' })).not.toBeInTheDocument()
  })
})
