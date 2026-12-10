/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import {
  NumberedListContext,
  type NumberedListContextValue
} from '@Pimcore/components/form/controls/numbered-list/provider/numbered-list/numbered-list-provider'
import { FieldCollectionToolStrip, type FieldCollectionToolStripProps } from './field-collection-tool-strip'

// the provider module reaches the sdk app barrel (and with it antd-style,
// untranspiled ESM) through use-data-object-draft — the strip only reads the
// type titles from it
jest.mock('./providers/use-field-collection', () => ({
  useFieldCollection: () => ({
    data: {
      items: [
        { key: 'firstType', title: 'First type' },
        { key: 'secondType', title: 'Second type' }
      ]
    }
  })
}))

// the real buttons, dropdown and tool strip transitively import antd-style
// (untranspiled ESM, which jest cannot load) — the strip's add wiring is what
// is under test, so they shrink to plain elements that keep the click contracts
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: ({ icon, onClick, disabled }: any) => (
    <button
      data-testid={ `icon-button-${icon.value as string}` }
      disabled={ disabled }
      onClick={ onClick }
      type='button'
    />
  )
}))

// antd's menu hands its item onClick an info object carrying the DOM event
jest.mock('@Pimcore/components/dropdown/dropdown', () => ({
  Dropdown: ({ menu, children }: any) => (
    <div>
      {children}
      {menu.items.map((item: any) => (
        <button
          data-testid={ `dropdown-item-${item.label as string}` }
          key={ item.key }
          onClick={ (e) => item.onClick({ key: item.key, domEvent: e }) }
          type='button'
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}))

jest.mock('@Pimcore/components/toolstrip/tool-strip', () => ({
  ToolStrip: ({ children }: any) => <div>{children}</div>
}))

jest.mock('@Pimcore/components/split/split', () => ({
  Split: ({ children }: any) => <>{children}</>
}))

jest.mock('@Pimcore/components/space/space', () => ({
  Space: ({ children }: any) => <>{children}</>
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

const add = jest.fn()

const numberedListContext = {
  store: { subscribe: () => () => {}, getSnapshot: () => [] },
  operations: {
    add,
    getValue: () => 'firstType'
  }
} as unknown as NumberedListContextValue

const renderToolStrip = (props: Partial<FieldCollectionToolStripProps>): void => {
  render(
    <NumberedListContext.Provider value={ numberedListContext }>
      <FieldCollectionToolStrip
        allowedTypes={ ['firstType'] }
        disallowAdd={ false }
        disallowDelete={ false }
        disallowReorder={ false }
        field={ 1 }
        layoutDefinition={ { title: 'collection' } as unknown as FieldCollectionToolStripProps['layoutDefinition'] }
        { ...props }
      />
    </NumberedListContext.Provider>
  )
}

describe('FieldCollectionToolStrip', () => {
  beforeEach(() => { add.mockClear() })

  it('inserts right below the clicked item when the single allowed type is added directly', () => {
    renderToolStrip({ field: 1, allowedTypes: ['firstType'] })

    fireEvent.click(screen.getByTestId('icon-button-new'))

    expect(add).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledWith({ type: 'firstType' }, 2)
  })

  it('inserts right below the clicked item when a type is picked from the menu', () => {
    renderToolStrip({ field: 2, allowedTypes: ['firstType', 'secondType'] })

    fireEvent.click(screen.getByTestId('dropdown-item-Second type'))

    expect(add).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledWith({ type: 'secondType' }, 3)
  })
})
