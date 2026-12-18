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
import { render, screen } from '@testing-library/react'
import { ElementCellContent, type ElementCellContentProps } from './element-cell-content'
import {
  IsElementSelectorListingProvider
} from '@Pimcore/modules/element/element-selector/provider/is-element-selector-listing/is-element-selector-listing-provider'

jest.mock('./element-cell.styles', () => ({
  useStyle: () => ({ styles: new Proxy({}, { get: (_, key) => String(key) }) })
}))
jest.mock('@Pimcore/components/drag-and-drop/hooks/use-droppable', () => ({
  useDroppable: () => ({ getStateClasses: () => [] })
}))
jest.mock('@Pimcore/modules/element/element-helper', () => ({
  isElementReference: () => false
}))
jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: () => null
}))
jest.mock('@sdk/components', () => ({
  useEditMode: () => ({
    fireOnUpdateCellDataEvent: jest.fn(),
    isInEditMode: false,
    disableEditMode: jest.fn()
  }),
  Input: () => null
}))
// The tag only links to the element when it receives an id, so the id it gets is what decides navigation.
jest.mock('@Pimcore/components/element-tag/element-tag', () => ({
  ElementTag: ({ id, path }: { id?: number, path?: string }) => (
    <span
      data-id={ id === undefined ? 'none' : String(id) }
      data-testid="element-tag"
    >
      { path }
    </span>
  )
}))

const cellProps = (allowTextInput = false): ElementCellContentProps => ({
  row: { original: {} },
  column: { columnDef: { meta: { config: { allowTextInput } } } },
  getValue: () => null,
  getElementInfo: () => ({
    elementType: 'data-object',
    id: 9,
    fullPath: '/Product Data/Cars/jaguar/E-Type'
  })
}) as unknown as ElementCellContentProps

describe('ElementCellContent', () => {
  it('lets the path tag open the element in a regular grid', () => {
    render(<ElementCellContent { ...cellProps() } />)

    const tag = screen.getByTestId('element-tag')

    expect(tag).toHaveTextContent('/Product Data/Cars/jaguar/E-Type')
    expect(tag).toHaveAttribute('data-id', '9')
  })

  it('does not let the path tag open the element inside the element selector listing', () => {
    render(
      <IsElementSelectorListingProvider>
        <ElementCellContent { ...cellProps() } />
      </IsElementSelectorListingProvider>
    )

    const tag = screen.getByTestId('element-tag')

    expect(tag).toHaveTextContent('/Product Data/Cars/jaguar/E-Type')
    expect(tag).toHaveAttribute('data-id', 'none')
  })

  it('keeps the path tag plain text when the column allows text input', () => {
    render(<ElementCellContent { ...cellProps(true) } />)

    expect(screen.getByTestId('element-tag')).toHaveAttribute('data-id', 'none')
  })
})
