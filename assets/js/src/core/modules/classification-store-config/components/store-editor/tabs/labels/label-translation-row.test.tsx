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
    t: (key: string, options?: Record<string, unknown>) => options?.language !== undefined ? `${key}:${String(options.language)}` : key
  }),
  initReactI18next: { type: '3rdParty', init: () => {} }
}))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => <span /> }))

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

const mockUpdate = jest.fn()
let mockCollection: { data?: { labels: unknown[] }, isError: boolean }
jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  useClassificationStoreLabelCollectionQuery: () => mockCollection,
  useClassificationStoreLabelUpdateMutation: () => [mockUpdate, { isLoading: false }]
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen, waitFor } from '@testing-library/react'
// eslint-disable-next-line import/first
import userEvent from '@testing-library/user-event'
// eslint-disable-next-line import/first
import { LabelTranslationRow } from './label-translation-row'

jest.setTimeout(30000)

const TITLE = 'classification-store.label-title'
const DESCRIPTION = 'classification-store.label-description'
const SAVE = 'classification-store.labels.aria.save-row:de'

beforeEach(() => {
  mockUpdate.mockReset().mockResolvedValue({ data: { entityType: 'key', entityId: 7, labels: [] } })
  mockTrackError.mockClear()
  mockSuccess.mockClear()
  mockCollection = {
    data: {
      labels: [
        { language: 'en', title: 'Height', description: 'How tall' },
        { language: 'de', title: 'Höhe', description: 'Wie hoch' }
      ]
    },
    isError: false
  }
})

const renderRow = (): ReturnType<typeof render> => render(
  <LabelTranslationRow
    entity={ { id: 7, name: 'height' } }
    entityType="key"
    gridStyle={ {} }
    sourceLanguage="en"
    targetLanguage="de"
  />
)

const field = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(`${label} de`)

describe('one entity across two languages', () => {
  it('shows the source read-only beside the editable target', () => {
    renderRow()

    expect(screen.getByText('Height')).toBeInTheDocument()
    expect(screen.getByText('How tall')).toBeInTheDocument()
    expect(field(TITLE).value).toBe('Höhe')
    expect(field(DESCRIPTION).value).toBe('Wie hoch')
  })

  it('writes the target language only, leaving the source untouched', async () => {
    const user = userEvent.setup({ delay: null })
    renderRow()

    await user.clear(field(TITLE))
    await user.type(field(TITLE), 'Hoehe')
    await user.click(screen.getByLabelText(SAVE))

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(mockUpdate.mock.calls[0][0].classificationStoreLabelsUpdate.labels).toEqual([
      { language: 'de', title: 'Hoehe', description: 'Wie hoch' }
    ])
  })

  it('reads clearing both target fields as the delete gesture', async () => {
    const user = userEvent.setup({ delay: null })
    renderRow()

    await user.clear(field(TITLE))
    await user.clear(field(DESCRIPTION))

    expect(screen.getByText('classification-store.label-will-be-removed')).toBeInTheDocument()

    await user.click(screen.getByLabelText(SAVE))

    await waitFor(() => { expect(mockUpdate).toHaveBeenCalled() })
    expect(mockUpdate.mock.calls[0][0].classificationStoreLabelsUpdate.labels).toEqual([
      { language: 'de', title: '', description: '' }
    ])
  })

  it('says so when the source language stores nothing', () => {
    mockCollection = { data: { labels: [{ language: 'de', title: 'Höhe', description: null }] }, isError: false }
    renderRow()

    expect(screen.getByText('classification-store.labels.source-missing')).toBeInTheDocument()
  })

  it('offers no save until the target changed', async () => {
    const user = userEvent.setup({ delay: null })
    renderRow()

    expect(screen.getByLabelText(SAVE)).toBeDisabled()

    await user.type(field(DESCRIPTION), '!')
    expect(screen.getByLabelText(SAVE)).toBeEnabled()
  })
})
