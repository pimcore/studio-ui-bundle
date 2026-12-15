/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo, useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { Form } from '@Pimcore/components/form/form'
import { type BatchEdit, BatchEditContext } from './batch-edit-provider'
import { BatchEditListContainer } from './batch-edit-list-container'

// The list itself (drag-and-drop sorting) has its own suite; a flat stand-in keeps each row's
// tag, toolbar and body addressable.
jest.mock('@Pimcore/components/stack-list/stack-list', () => ({
  StackList: ({ items }: { items: Array<{ id: string, children: React.ReactNode, renderRightToolbar: React.ReactNode, body: React.ReactNode }> }) => (
    <ul>
      {items.map((item) => (
        <li
          data-testid={ `row-${item.id}` }
          key={ item.id }
        >
          {item.children}
          {item.renderRightToolbar}
          {item.body}
        </li>
      ))}
    </ul>
  )
}))

// The language control reads the user's permitted languages from the store.
jest.mock('@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control', () => ({
  PermissionBasedLanguageSelectionControl: ({ value, excludeLocales, isNullable, onChange }: {
    value: string | null
    excludeLocales: string[]
    isNullable: boolean
    onChange: (language: string | null) => void
  }) => (
    <select
      aria-label="language"
      data-exclude={ excludeLocales.join(',') }
      data-nullable={ String(isNullable) }
      onChange={ (event) => { onChange(event.target.value === '' ? null : event.target.value) } }
      value={ value ?? '' }
    >
      <option value="" />
      <option value="en">en</option>
      <option value="de">de</option>
    </select>
  )
}))

// The container translates through the i18next singleton rather than react-i18next.
jest.mock('i18next', () => ({ t: (key: string) => key }))

jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => ({ contentLanguages: ['en', 'de'] })
}))

// The toolbar buttons reach the SDK barrels; icons resolve through the DI container.
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@sdk/components', () => ({
  ...jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkComponentsMock,
  Icon: () => null
}))
jest.mock('@sdk/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)

jest.mock('@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver', () => ({
  useDynamicTypeResolver: () => ({
    getComponentRenderer: ({ dynamicTypeIds }: { dynamicTypeIds: string[] }) => ({
      ComponentRenderer: dynamicTypeIds.includes('input')
        ? ({ batchEdit }: { batchEdit: BatchEdit }) => <span>editor for {batchEdit.key}</span>
        : null
    })
  })
}))

const edit = (rowId: string, overrides: Partial<BatchEdit> = {}): BatchEdit => ({
  key: 'title',
  type: 'metadata.input',
  frontendType: 'input',
  group: ['metadata'],
  localizable: false,
  locale: null,
  rowId,
  ...overrides
}) as unknown as BatchEdit

let currentEdits: BatchEdit[] = []

const Host = ({ edits }: { edits: BatchEdit[] }): React.JSX.Element => {
  const [batchEdits, setBatchEdits] = useState(edits)
  const value = useMemo(() => ({ batchEdits, setBatchEdits }), [batchEdits])
  currentEdits = batchEdits

  return (
    <BatchEditContext.Provider value={ value }>
      <Form><BatchEditListContainer /></Form>
    </BatchEditContext.Provider>
  )
}

describe('BatchEditListContainer (assets)', () => {
  it('shows the empty state without rows', () => {
    render(<Host edits={ [] } />)

    expect(screen.getByText('batch-edit.no-content')).toBeInTheDocument()
  })

  it('shows each row with its field tag and the editor for its type', () => {
    render(<Host edits={ [edit('a'), edit('b', { key: 'alt' })] } />)

    const first = within(screen.getByTestId('row-a'))
    expect(first.getByText('title')).toBeInTheDocument()
    expect(first.getByText('editor for title')).toBeInTheDocument()
    expect(within(screen.getByTestId('row-b')).getByText('editor for alt')).toBeInTheDocument()
  })

  it('says so when no batch-edit editor exists for the type', () => {
    render(<Host edits={ [edit('a', { type: 'metadata.image', frontendType: 'image' })] } />)

    expect(screen.getByText('Dynamic Field Filter not supported')).toBeInTheDocument()
  })

  it('removes a row', () => {
    render(<Host edits={ [edit('a'), edit('b', { key: 'alt' })] } />)

    fireEvent.click(within(screen.getByTestId('row-a')).getByRole('button', { name: 'remove' }))

    expect(screen.queryByTestId('row-a')).not.toBeInTheDocument()
    expect(currentEdits.map((e) => e.rowId)).toEqual(['b'])
  })

  it('offers a language selection only on localizable rows', () => {
    render(<Host edits={ [edit('a'), edit('b', { key: 'caption', localizable: true })] } />)

    expect(within(screen.getByTestId('row-a')).queryByRole('combobox', { name: 'language' })).not.toBeInTheDocument()
    expect(within(screen.getByTestId('row-b')).getByRole('combobox', { name: 'language' })).toBeInTheDocument()
  })

  describe('sibling rows of the same localizable field', () => {
    const caption = (rowId: string, locale: string | null): BatchEdit => edit(rowId, { key: 'caption', localizable: true, locale })

    it('exclude the locales the other rows already use, and the language-neutral option once it is taken', () => {
      render(<Host edits={ [caption('a', null), caption('b', 'en'), caption('c', 'de')] } />)

      const languageOf = (rowId: string): HTMLElement => within(screen.getByTestId(`row-${rowId}`)).getByRole('combobox', { name: 'language' })

      expect(languageOf('a')).toHaveAttribute('data-exclude', 'en,de')
      expect(languageOf('a')).toHaveAttribute('data-nullable', 'true')
      expect(languageOf('b')).toHaveAttribute('data-exclude', 'de')
      expect(languageOf('b')).toHaveAttribute('data-nullable', 'false')
    })

    it('ignore rows of the same key in another group', () => {
      render(<Host edits={ [caption('a', null), edit('b', { key: 'caption', localizable: true, locale: 'en', group: ['system'] })] } />)

      const language = within(screen.getByTestId('row-a')).getByRole('combobox', { name: 'language' })
      expect(language).toHaveAttribute('data-exclude', '')
    })

    it('change the locale of their own row only', () => {
      render(<Host edits={ [caption('a', null), caption('b', 'en')] } />)

      fireEvent.change(within(screen.getByTestId('row-a')).getByRole('combobox', { name: 'language' }), { target: { value: 'de' } })

      expect(currentEdits.map((e) => e.locale)).toEqual(['de', 'en'])
    })
  })
})
