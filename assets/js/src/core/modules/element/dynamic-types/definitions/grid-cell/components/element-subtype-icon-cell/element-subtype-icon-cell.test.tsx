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
import { ElementSubtypeIconCell } from './element-subtype-icon-cell'
import { type ElementType } from '@Pimcore/types/enums/element/element-type'

// The icon library is resolved through the DI container; the icon name is what the cell decides.
// Like the real Icon, the stand-in spreads the remaining props (the tooltip's mouse handlers).
jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: ({ value, ...props }: { value: string }) => (
    <span
      data-testid={ `icon-${value}` }
      { ...props }
    />
  )
}))

const renderSubtypeIcon = (value: unknown, elementType: ElementType = 'asset', rowOriginal: Record<string, unknown> = {}): void => {
  render(
    <ElementSubtypeIconCell
      { ...buildGridCellProps({ value, rowOriginal }) }
      elementType={ elementType }
    />
  )
}

describe('ElementSubtypeIconCell', () => {
  it.each([
    ['image', 'image'],
    ['video', 'video'],
    ['audio', 'audio'],
    ['document', 'document'],
    ['archive', 'folder'],
    ['folder', 'folder'],
    ['page', 'file'],
    ['snippet', 'snippet'],
    ['email', 'mail'],
    ['link', 'hardlink'],
    ['object', 'data-object'],
    ['dataObject', 'data-object'],
    ['data-object', 'data-object'],
    ['variant', 'data-object-variant']
  ])('shows the %s subtype as the %s icon', (subtype, icon) => {
    renderSubtypeIcon(subtype)

    expect(screen.getByTestId(`icon-${icon}`)).toBeInTheDocument()
  })

  it('falls back to the element type icon for an unknown subtype', () => {
    renderSubtypeIcon('hardlink-target', 'document')

    expect(screen.getByTestId('icon-document')).toBeInTheDocument()
  })

  it('reads the subtype from the row when the column has no value', () => {
    renderSubtypeIcon(undefined, 'asset', { subType: 'video' })

    expect(screen.getByTestId('icon-video')).toBeInTheDocument()
  })

  it('prefers the column value over the row subtype', () => {
    renderSubtypeIcon('image', 'asset', { subType: 'video' })

    expect(screen.getByTestId('icon-image')).toBeInTheDocument()
  })

  it('names the subtype in a capitalized tooltip', async () => {
    renderSubtypeIcon('snippet', 'document')

    fireEvent.mouseEnter(screen.getByTestId('icon-snippet'))

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Snippet')
  })
})
