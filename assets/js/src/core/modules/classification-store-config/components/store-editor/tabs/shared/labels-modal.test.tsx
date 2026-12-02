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
    t: (key: string, options?: Record<string, unknown>) => options?.name !== undefined ? `${key}:${String(options.name)}` : key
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

// The installation of this test has enabled these three.
jest.mock('@Pimcore/modules/classification-store-config/hooks/use-configured-languages', () => ({
  useConfiguredLanguages: () => ({ languages: ['en', 'de', 'fr'], defaultLanguage: 'en' })
}))

// What the store already holds, which is the other half of what the picker offers. 'es_MX' is a
// locale this installation has not enabled: it got in by import, and the store holds it.
let mockStoredLanguages: string[]
jest.mock(
  '@Pimcore/modules/classification-store-config/components/store-editor/tabs/labels/use-store-label-languages',
  () => ({ useStoreLabelLanguages: () => ({ languages: mockStoredLanguages, isLoading: false }) })
)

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

const mockUpdate = jest.fn()
let mockCollection: { data?: { labels: unknown[] }, isFetching: boolean, isError: boolean }
jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  useClassificationStoreLabelCollectionQuery: () => mockCollection,
  useClassificationStoreLabelUpdateMutation: () => [mockUpdate, { isLoading: false }]
}))

jest.mock('@Pimcore/components/modal/modal', () => ({
  Modal: (props: any) => props.open === true
    ? (
      <div role="dialog">
        {props.children}
        <button
          onClick={ props.onOk }
          type="button"
        >
          ok
        </button>
        <button
          onClick={ props.onCancel }
          type="button"
        >
          cancel
        </button>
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
import { LabelsModal, type ILabelsModalProps } from './labels-modal'

jest.setTimeout(30000)

const LANGUAGE = 'classification-store.label-language'
const TITLE = 'classification-store.label-title'
const DESCRIPTION = 'classification-store.label-description'

const stored = (labels: Array<{ language: string, title: string | null, description: string | null }>): void => {
  mockCollection = { data: { labels }, isFetching: false, isError: false }
}

beforeEach(() => {
  mockUpdate.mockReset().mockResolvedValue({ data: { entityType: 'key', entityId: 7, labels: [] } })
  mockTrackError.mockClear()
  mockSuccess.mockClear()
  mockConfirm.mockClear()
  mockStoredLanguages = ['en', 'es_MX']
  stored([{ language: 'en', title: 'Height', description: 'How tall' }])
})

const STORE_ID = 3

const props = (overrides: Partial<ILabelsModalProps> = {}): ILabelsModalProps => ({
  open: true,
  storeId: STORE_ID,
  entityType: 'key',
  entityId: 7,
  entityName: 'height',
  onCancel: jest.fn(),
  ...overrides
})

const renderModal = (overrides: Partial<ILabelsModalProps> = {}): ReturnType<typeof render> =>
  render(<LabelsModal { ...props(overrides) } />)

const field = (label: string, row: number): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>(`${label} ${row}`)

const languageField = (row: number): HTMLSelectElement =>
  screen.getByLabelText<HTMLSelectElement>(`${LANGUAGE} ${row}`)

/** The languages the row's picker offers, leaving out the empty placeholder entry. */
const languagesOffered = (row: number): string[] =>
  [...languageField(row).options].map((option) => option.value).filter((value) => value !== '')

const clickOk = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(screen.getByRole('button', { name: 'ok' }))
}

const writesOfLastSave = (): Array<Record<string, string>> =>
  mockUpdate.mock.calls[mockUpdate.mock.calls.length - 1][0].classificationStoreLabelsUpdate.labels

describe('the labels editor', () => {
  it('shows a row per stored language with its title and description', () => {
    stored([
      { language: 'de', title: 'Höhe', description: null },
      { language: 'en', title: 'Height', description: 'How tall' }
    ])
    renderModal()

    expect(languageField(1).value).toBe('de')
    expect(field(TITLE, 1).value).toBe('Höhe')
    expect(field(DESCRIPTION, 1).value).toBe('')
    expect(languageField(2).value).toBe('en')
    expect(field(DESCRIPTION, 2).value).toBe('How tall')
  })

  it('offers what the store holds and what the installation has enabled, and nothing else', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.click(screen.getByRole('button', { name: /classification-store.add-label/ }))

    expect(languagesOffered(2)).toEqual(['de', 'en', 'es_MX', 'fr'])
  })

  it('saves a language the store holds though the installation has not enabled it', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.click(screen.getByRole('button', { name: /classification-store.add-label/ }))
    await user.selectOptions(languageField(2), 'es_MX')
    await user.type(field(TITLE, 2), 'Altura')
    await clickOk(user)

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(writesOfLastSave()).toEqual([
      { language: 'en', title: 'Height', description: 'How tall' },
      { language: 'es_MX', title: 'Altura', description: '' }
    ])
  })

  /**
   * A language the store holds is the one case neither the installation's list nor a loaded row
   * covers on its own, so the row it was loaded into must keep offering it.
   */
  it('keeps a loaded language pickable although neither list names it', () => {
    mockStoredLanguages = []
    stored([{ language: 'nl', title: 'Hoogte', description: null }])
    renderModal()

    expect(languagesOffered(1)).toContain('nl')
    expect(languageField(1).value).toBe('nl')
  })

  it('treats clearing both fields and removing the row as the same delete', async () => {
    const user = userEvent.setup({ delay: null })
    stored([
      { language: 'en', title: 'Height', description: 'How tall' },
      { language: 'de', title: 'Höhe', description: 'Wie hoch' }
    ])
    const { unmount } = renderModal()

    await user.clear(field(TITLE, 2))
    await user.clear(field(DESCRIPTION, 2))
    expect(screen.getByText('classification-store.label-will-be-removed')).toBeInTheDocument()
    await clickOk(user)

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    const cleared = writesOfLastSave()
    unmount()

    mockUpdate.mockClear()
    renderModal()
    await user.click(screen.getAllByLabelText('classification-store.aria.remove-label:de')[0])
    await clickOk(user)

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(writesOfLastSave()).toEqual(cleared)
    expect(cleared).toEqual([
      { language: 'en', title: 'Height', description: 'How tall' },
      { language: 'de', title: '', description: '' }
    ])
  })

  it('refuses a duplicate language instead of letting the server answer 422', async () => {
    const user = userEvent.setup({ delay: null })
    renderModal()

    await user.click(screen.getByRole('button', { name: /classification-store.add-label/ }))
    await user.selectOptions(languageField(2), 'en')
    await user.type(field(TITLE, 2), 'Second')

    expect(await screen.findAllByText('classification-store.label-language-duplicate')).toHaveLength(2)
    await clickOk(user)

    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('reports a failed save and keeps the editor open', async () => {
    const user = userEvent.setup({ delay: null })
    mockUpdate.mockResolvedValue({ error: { status: 500 } })
    const onCancel = jest.fn()
    renderModal({ onCancel })

    await user.type(field(TITLE, 1), '!')
    await clickOk(user)

    await waitFor(() => { expect(mockTrackError).toHaveBeenCalled() })
    expect(onCancel).not.toHaveBeenCalled()
    expect(mockSuccess).not.toHaveBeenCalled()
  })
})
