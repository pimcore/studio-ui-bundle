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
 * A classification store filter row keeps its editor across a change of its own settings.
 *
 * Every other filter row is told apart by its id, but all rows of one classification store column
 * carry the column's key as their id, so the panel keys them by their configuration - the scope
 * included, because "any group" and "all groups" are two rows of one key and would otherwise be
 * one. That makes a setting change a different row to React, which tears the editor down and
 * builds a fresh one in its place. An editor that keeps what it shows in state of its own loses it
 * there: the relation filter holds its selected elements in `useState` and never reads them back
 * from the filter value, so the row goes blank while the filter still carries the ids, and the
 * next selection replaces what is stored instead of extending it.
 *
 * So a row carries an identity of its own, created with the row and stored with it, that none of
 * its settings change. A row stored before rows carried one has none, and falls back to being
 * keyed by its configuration as before.
 */

import React, { useEffect, useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { type IDynamicFilter } from '../dynamic-filter/provider/dynamic-filter-provider'
import { FieldFilters } from './field-filters'

/** How often an editor was built, which is what a row losing its identity shows up as. */
let editorMounts = 0

const ADD_ELEMENT = 'add element'

jest.mock('../dynamic-filter/dynamic-filter', () => ({
  /**
   * Stands for an editor that keeps what it shows in state of its own, the way the relation filter
   * does - it merges a new selection into its `items` and restores them from nothing.
   */
  DynamicFilter: ({ onChange }: { onChange: (data: unknown) => void }) => {
    const [picked, setPicked] = useState<string[]>([])

    useEffect(() => {
      editorMounts += 1
    }, [])

    const add = (): void => {
      const next = [...picked, `element-${picked.length + 1}`]

      setPicked(next)
      onChange(next)
    }

    return (
      <div>
        <button onClick={ add }>{ADD_ELEMENT}</button>
        <span data-testid="selection">{picked.join(',')}</span>
      </div>
    )
  }
}))

jest.mock('../stack-list/stack-list', () => ({
  StackList: ({ items }: { items: Array<{ key: string, body: React.ReactNode }> }) => (
    <div>
      {items.map((item) => (
        <div
          data-testid="row"
          key={ item.key }
        >
          {item.body}
        </div>
      ))}
    </div>
  )
}))

jest.mock('../select/select', () => ({
  Select: ({ options, value, onChange, 'aria-label': ariaLabel }: {
    options: Array<{ value: string, label: string, disabled?: boolean }>
    value: string
    onChange: (value: string) => void
    'aria-label': string
  }) => (
    <select
      aria-label={ ariaLabel }
      onChange={ (event) => { onChange(event.target.value) } }
      value={ value }
    >
      {options.map((option) => (
        <option
          disabled={ option.disabled }
          key={ option.value }
          value={ option.value }
        >{option.label}</option>
      ))}
    </select>
  )
}))

jest.mock('../flex/flex', () => ({ Flex: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))
jest.mock('../icon-button/icon-button', () => ({ IconButton: () => null }))
jest.mock('../tag/tag', () => ({ Tag: () => null }))
jest.mock('../tooltip/tooltip', () => ({ Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
jest.mock('@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control', () => ({
  PermissionBasedLanguageSelectionControl: () => null
}))

// no filter type resolves, so the operator selector stays out of the way of the scope selector
jest.mock('@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver', () => ({
  useDynamicTypeResolver: () => ({ getType: () => null })
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

const STORE_TYPE = 'dataobject.classificationstore'
const SCOPE_LABEL = 'classification-store.filter.group-scope.label'
const ROW_ID = '1b0d6f1e-5f3c-4a21-9a2e-0f4c2b7d8e55'

const row = (config: Record<string, unknown>): IDynamicFilter => ({
  id: 'technicalAttributes',
  translationKey: 'Length',
  type: STORE_TYPE,
  frontendType: 'manyToManyRelation',
  data: undefined,
  config: {
    keyId: 9,
    groupId: 7,
    variant: null,
    groupTitle: null,
    groupTitleTranslated: false,
    translationKey: 'Length',
    ...config
  }
})

/** A row as the picker builds it today: scoped, and carrying an identity of its own. */
const identifiedRow = row({ groupScope: 'any', rowId: ROW_ID })

const renderRows = (data: IDynamicFilter[]): jest.Mock => {
  const onChange = jest.fn()

  render(
    <FieldFilters
      data={ data }
      onChange={ onChange }
    />
  )

  return onChange
}

const switchScopeTo = (scope: string): void => {
  fireEvent.change(screen.getByLabelText(SCOPE_LABEL), { target: { value: scope } })
}

const addElement = (): void => {
  fireEvent.click(screen.getByText(ADD_ELEMENT))
}

const selection = (): string => screen.getByTestId('selection').textContent ?? ''

beforeEach(() => {
  editorMounts = 0
})

describe('a classification store filter row carrying an identity of its own', () => {
  it('keeps the editor it was rendered with when its scope is switched', () => {
    renderRows([identifiedRow])

    expect(editorMounts).toBe(1)

    switchScopeTo('all')

    expect(editorMounts).toBe(1)
  })

  // what the user sees of the remount: the row reads empty while the filter still holds the value
  it('still shows what was entered after the scope is switched', () => {
    renderRows([identifiedRow])

    addElement()

    expect(selection()).toBe('element-1')

    switchScopeTo('all')

    expect(selection()).toBe('element-1')
  })

  // the editor merges into what it holds, so a selection lost to a remount is also overwritten
  it('extends the entered value rather than replacing it after the scope is switched', () => {
    renderRows([identifiedRow])

    addElement()
    switchScopeTo('all')
    addElement()

    expect(selection()).toBe('element-1,element-2')
  })

  // the stored configuration is what a reloaded filter is restored from, so the identity rides in it
  it('keeps its identity in the configuration it is stored under when its scope is switched', () => {
    const onChange = renderRows([identifiedRow])

    switchScopeTo('all')

    const [switched] = onChange.mock.calls[0][0]

    expect(switched.config.rowId).toBe(ROW_ID)
    expect(switched.config.groupScope).toBe('all')
  })
})

describe('a classification store filter row stored before rows carried an identity', () => {
  // the fallback: two rows of one key still differ, which is what the configuration was keyed for
  it('tells two sibling rows of one key apart by their configuration', () => {
    // a duplicate list key is a React warning, and the point of this test is that there is none
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

    try {
      renderRows([row({ groupScope: 'any' }), row({ groupScope: 'all' })])

      expect(screen.getAllByTestId('row')).toHaveLength(2)
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      consoleError.mockRestore()
    }
  })

  // an identified row and one without must not land on one key either
  it('is told apart from a row that carries an identity', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

    try {
      renderRows([row({ groupScope: 'any' }), row({ groupScope: 'all', rowId: ROW_ID })])

      expect(screen.getAllByTestId('row')).toHaveLength(2)
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      consoleError.mockRestore()
    }
  })
})
