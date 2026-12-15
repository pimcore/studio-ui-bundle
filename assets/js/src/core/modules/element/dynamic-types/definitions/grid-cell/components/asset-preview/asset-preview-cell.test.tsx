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
import { type CellContext } from '@tanstack/react-table'
import { buildGridCellProps } from '@test-utils/grid-cell'
import { type Asset } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
import { IsElementSelectorListingProvider } from '@Pimcore/modules/element/element-selector/provider/is-element-selector-listing/is-element-selector-listing-provider'
import { AssetPreviewCell } from './asset-preview-cell'

const mockOpenAsset = jest.fn()
// The asset helper opens widgets through the app's DI container.
jest.mock('@Pimcore/modules/asset/hooks/use-asset-helper', () => ({
  useAssetHelper: () => ({ openAsset: mockOpenAsset })
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: ({ value, options }: { value: string, options?: { width: number, height: number } }) => (
    <span
      data-height={ options?.height }
      data-testid={ `icon-${value}` }
      data-width={ options?.width }
    />
  )
}))

const renderPreview = (value: unknown, { inElementSelector = false } = {}): void => {
  const cell = <AssetPreviewCell { ...(buildGridCellProps({ value, rowOriginal: { id: 21 } }) as unknown as CellContext<Asset, string | undefined>) } />

  render(inElementSelector ? <IsElementSelectorListingProvider>{cell}</IsElementSelectorListingProvider> : cell)
}

describe('AssetPreviewCell', () => {
  beforeEach(() => {
    mockOpenAsset.mockClear()
  })

  describe('with a thumbnail', () => {
    it('shows the thumbnail and opens the row asset on click', () => {
      renderPreview({ thumbnail: '/thumb/21.png' })

      const image = screen.getByRole('img')
      expect(image).toHaveAttribute('src', '/thumb/21.png')
      expect(image).toHaveStyle({ cursor: 'pointer' })

      fireEvent.click(image)

      expect(mockOpenAsset).toHaveBeenCalledWith({ config: { id: 21 } })
    })

    it('is a plain, non-clickable image inside the element selector', () => {
      renderPreview({ thumbnail: '/thumb/21.png' }, { inElementSelector: true })

      const image = screen.getByRole('img')
      expect(image).not.toHaveStyle({ cursor: 'pointer' })

      fireEvent.click(image)

      expect(mockOpenAsset).not.toHaveBeenCalled()
    })

    it('falls back to the icon when the thumbnail is null', () => {
      renderPreview({ thumbnail: null, icon: { value: 'pdf' } })

      expect(screen.queryByRole('img')).not.toBeInTheDocument()
      expect(screen.getByTestId('icon-pdf')).toBeInTheDocument()
    })
  })

  describe('with an icon', () => {
    it('shows a 50px icon as an "open" button that opens the row asset', () => {
      renderPreview({ icon: { value: 'pdf' } })

      const icon = screen.getByTestId('icon-pdf')
      expect(icon).toHaveAttribute('data-width', '50')
      expect(icon).toHaveAttribute('data-height', '50')

      fireEvent.click(screen.getByRole('button', { name: 'open' }))

      expect(mockOpenAsset).toHaveBeenCalledWith({ config: { id: 21 } })
    })

    it('opens the asset on Enter', () => {
      renderPreview({ icon: { value: 'pdf' } })

      fireEvent.keyDown(screen.getByRole('button', { name: 'open' }), { key: 'Enter' })

      expect(mockOpenAsset).toHaveBeenCalledWith({ config: { id: 21 } })
    })

    it('shows the bare icon, without a button, inside the element selector', () => {
      renderPreview({ icon: { value: 'pdf' } }, { inElementSelector: true })

      expect(screen.getByTestId('icon-pdf')).toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })
  })

  it.each([
    ['no value', undefined],
    ['a value with neither thumbnail nor icon', { path: '/a.txt' }]
  ])('renders nothing for %s', (_label, value) => {
    renderPreview(value)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
