/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// The real grid rebuilds its cells on every render, which hides what this suite is about. The
// stand-in only records the columns object it is handed, so the memo can be read at the seam the
// cell actually latches: the column's identity.
const mockSeenColumns: unknown[] = []
jest.mock('@Pimcore/components/grid/grid', () => ({
  Grid: (props: { columns: unknown }) => {
    mockSeenColumns.push(props.columns)

    return <div />
  }
}))

// One `t` for the whole run, as the real hook hands back. A fresh function each call makes every
// memo that depends on it recompute every render, which hides a missing dependency rather than
// reporting it.
jest.mock('react-i18next', () => {
  const t = (key: string): string => key

  return {
    useTranslation: () => ({ t }),
    initReactI18next: { type: '3rdParty', init: () => {} }
  }
})

// The lookup is an RTK Query hook on the application's store. Its map is a memo dependency, so the
// stand-in hands back one object rather than an equal one per render.
jest.mock('@Pimcore/modules/translations/hooks/use-language-lookup', () => {
  const lookupMap = { en: 'English', de: 'German' }

  return {
    useLanguageLookup: () => ({
      lookupMap,
      isLoading: false,
      getDisplayName: (locale: string) => locale.toUpperCase()
    })
  }
})

// The header reaches the flag icons through the dependency injection container, which is not set
// up here; the leading column's cell renderer reaches antd-style through the layout components.
jest.mock('@Pimcore/modules/translations/table/language-column-header', () => ({
  LanguageColumnHeader: ({ display }: { display: string }) => <span>{display}</span>
}))
jest.mock('@Pimcore/components/flex/flex', () => ({
  Flex: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
}))
jest.mock('@Pimcore/components/text/text', () => ({
  Text: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>
}))

// Nothing is written here, so neither the endpoint nor the message sink is exercised.
jest.mock('@Pimcore/components/message/useMessage', () => ({ useMessage: () => ({ success: jest.fn() }) }))
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  ApiError: jest.fn()
}))
jest.mock(
  '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced',
  () => ({ useClassificationStoreLabelUpdateMutation: () => [jest.fn()] })
)

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render } from '@testing-library/react'
// eslint-disable-next-line import/first
import { type LabelEntity } from './label-entity'
// eslint-disable-next-line import/first
import { languageColumnId } from './label-grid-model'
// eslint-disable-next-line import/first
import { LabelsGrid } from './labels-grid'

// Held outside the render, so a re-render hands the grid the very same arrays rather than equal
// ones: what is asserted is the `editable` dependency and nothing else.
const LANGUAGES = ['en', 'de']
const ENTITIES: LabelEntity[] = [{ id: 11, name: 'weight', title: 'Weight', description: 'In kilograms' }]

const renderGrid = (editable: boolean): React.JSX.Element => (
  <LabelsGrid
    clearOverlaySignal={ 0 }
    editable={ editable }
    entities={ ENTITIES }
    entityType="key"
    field="title"
    labels={ {} }
    languages={ LANGUAGES }
  />
)

const lastColumns = (): any[] => mockSeenColumns[mockSeenColumns.length - 1] as any[]

const languageColumn = (columns: any[], language: string): any =>
  columns.find((column) => column.id === languageColumnId(language))

/**
 * The cell reads `editable` out of the column meta once and re-reads it only when the column
 * object changes identity, so a meta edited in place never reaches it.
 */
describe('the labels grid columns', () => {
  beforeEach(() => { mockSeenColumns.length = 0 })

  it('are built again when the labels arrive and the cells become editable', () => {
    const { rerender } = render(renderGrid(false))

    const before = lastColumns()
    expect(languageColumn(before, 'de').meta.editable).toBe(false)

    rerender(renderGrid(true))

    const after = lastColumns()
    expect(after).not.toBe(before)
    expect(languageColumn(after, 'de').meta.editable).toBe(true)
  })
})
