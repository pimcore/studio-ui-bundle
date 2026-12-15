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
import { buildGridCellProps } from '@test-utils/grid-cell'
import { type AbstractGridCellDefinition } from '../../dynamic-type-grid-cell-abstract'
import { OpenElementCell } from './open-element-cell'

const mockOpenElement = jest.fn(async () => {})
const mockMapToElementType = jest.fn((type: string): string | undefined => ({
  asset: 'asset',
  document: 'document',
  object: 'data-object'
} satisfies Record<string, string>)[type])

// The element helper opens widgets through the app's DI container and router.
jest.mock('@Pimcore/modules/element/hooks/use-element-helper', () => ({
  useElementHelper: () => ({ openElement: mockOpenElement, mapToElementType: mockMapToElementType })
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: ({ value }: { value: string }) => <span data-testid={ `icon-${value}` } />
}))

const renderOpenElementCell = (rowOriginal: Record<string, unknown>): void => {
  render(<OpenElementCell { ...(buildGridCellProps({ rowOriginal }) as unknown as AbstractGridCellDefinition) } />)
}

describe('OpenElementCell', () => {
  beforeEach(() => {
    mockOpenElement.mockClear()
  })

  it('offers an "open" button with the open-folder icon', () => {
    renderOpenElementCell({ id: 12, type: 'object' })

    const button = screen.getByRole('button', { name: 'open' })
    expect(button).toContainElement(screen.getByTestId('icon-open-folder'))
  })

  it('opens the row element with its mapped element type on click', () => {
    renderOpenElementCell({ id: 12, type: 'object' })

    fireEvent.click(screen.getByRole('button', { name: 'open' }))

    expect(mockMapToElementType).toHaveBeenCalledWith('object')
    expect(mockOpenElement).toHaveBeenCalledWith({ id: 12, type: 'data-object' })
  })

  it('opens the element on Enter', () => {
    renderOpenElementCell({ id: 3, type: 'asset' })

    fireEvent.keyDown(screen.getByRole('button', { name: 'open' }), { key: 'Enter' })

    expect(mockOpenElement).toHaveBeenCalledWith({ id: 3, type: 'asset' })
  })

  it('renders no button for a row whose type is not an element type', () => {
    renderOpenElementCell({ id: 3, type: 'user' })

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
