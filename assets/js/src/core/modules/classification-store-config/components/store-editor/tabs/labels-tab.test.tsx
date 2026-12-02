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
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => {} }
}))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => <span /> }))

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({ getDynamicType: () => undefined })
}))

// The installation of this test has enabled these three.
jest.mock('@Pimcore/modules/classification-store-config/hooks/use-configured-languages', () => ({
  useConfiguredLanguages: () => ({ languages: ['en', 'de', 'fr'], defaultLanguage: 'de' })
}))

let mockStoredLanguages: string[]
let mockStoreIdAsked = 0
jest.mock('./labels/use-store-label-languages', () => ({
  useStoreLabelLanguages: (storeId: number) => {
    mockStoreIdAsked = storeId

    return { languages: mockStoredLanguages, isLoading: false }
  }
}))

jest.mock('./labels/use-label-entity-collection', () => ({
  useLabelEntityCollection: () => ({ entities: [], total: 0, isLoading: false, isFetching: false })
}))

jest.mock('./labels/label-translation-row', () => ({
  LabelTranslationRow: () => <div />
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

jest.mock('@Pimcore/components/content-layout/content-layout', () => ({
  ContentLayout: ({ children, renderTopBar }: any) => (
    <div>
      {renderTopBar}
      {children}
    </div>
  )
}))

jest.mock('@Pimcore/components/pagination/pagination', () => ({ Pagination: () => <div /> }))

jest.mock('@Pimcore/components/search-input/search-input', () => ({ SearchInput: () => <div /> }))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import userEvent from '@testing-library/user-event'
// eslint-disable-next-line import/first
import { LabelsTab } from './labels-tab'

jest.setTimeout(30000)

const STORE_ID = 3
const SOURCE = 'classification-store.labels.source-language'
const TARGET = 'classification-store.labels.target-language'

beforeEach(() => {
  // 'nl' is a locale this installation has not enabled: it got in by import, and the store holds it.
  mockStoredLanguages = ['en', 'nl']
  mockStoreIdAsked = 0
})

const picker = (label: string): HTMLSelectElement => screen.getByLabelText<HTMLSelectElement>(label)

/** What a picker offers, leaving out the empty placeholder entry. */
const offered = (label: string): string[] =>
  [...picker(label).options].map((option) => option.value).filter((value) => value !== '')

const renderTab = (): ReturnType<typeof render> => render(<LabelsTab storeId={ STORE_ID } />)

describe('the labels tab language pickers', () => {
  it('reads the languages of the store it is showing', () => {
    renderTab()

    expect(mockStoreIdAsked).toBe(STORE_ID)
  })

  it('offers as the source only the languages the store holds', () => {
    renderTab()

    expect(offered(SOURCE)).toEqual(['en', 'nl'])
  })

  it('offers as the target what the store holds plus what the installation has enabled', () => {
    renderTab()

    expect(offered(TARGET)).toEqual(['de', 'en', 'fr', 'nl'])
  })

  it('takes no free text for either language', () => {
    renderTab()

    expect(picker(SOURCE).tagName).toBe('SELECT')
    expect(picker(TARGET).tagName).toBe('SELECT')
  })

  // Listed second on purpose: picking the default must not be the same as picking the first.
  it('opens on the default language once the store turns out to hold it', () => {
    mockStoredLanguages = ['en', 'de']
    renderTab()

    expect(picker(SOURCE).value).toBe('de')
  })

  it('opens on the first language the store holds where the default is not one of them', () => {
    renderTab()

    expect(picker(SOURCE).value).toBe('en')
  })

  it('starts with no target picked, so nothing is written into a language nobody chose', () => {
    renderTab()

    expect(picker(TARGET).value).toBe('')
    expect(screen.getByText('classification-store.labels.pick-languages')).toBeInTheDocument()
  })

  it('says so rather than offering an empty picker when the store holds no labels at all', () => {
    mockStoredLanguages = []
    renderTab()

    expect(screen.getByText('classification-store.labels.no-stored-language')).toBeInTheDocument()
    expect(offered(SOURCE)).toEqual([])
  })

  it('shows the two columns once both languages are picked', async () => {
    const user = userEvent.setup({ delay: null })
    renderTab()

    await user.selectOptions(picker(TARGET), 'nl')

    expect(screen.queryByText('classification-store.labels.pick-languages')).not.toBeInTheDocument()
    expect(screen.getByText('classification-store.labels.no-entities')).toBeInTheDocument()
  })
})
