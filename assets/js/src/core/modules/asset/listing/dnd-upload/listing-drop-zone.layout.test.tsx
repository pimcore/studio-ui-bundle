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
import { ListingDropZone } from './listing-drop-zone'

// Renders the real styles and the real ModalUploadDragger markup: the layout breaks when any element between the
// drop area and the content is missing from the flex chain.
// antd-style ships ES modules only, which Jest does not load, so its engine (emotion) compiles the real rules here.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => {
  const { css } = jest.requireActual('@emotion/css')
  return {
    createStyles: (getStyles: any) => () => ({ styles: getStyles({ css, token: {} }) })
  }
})
jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useElementContext: () => ({ id: 42, elementType: 'asset' })
}))
jest.mock('@Pimcore/modules/asset/asset-api-slice-enhanced', () => ({
  useAssetGetByIdQuery: () => ({ currentData: { permissions: { create: true }, fullPath: '/Images/Cars' } })
}))
jest.mock('@Pimcore/components/element-tree/provider/tree-permission-provider/use-tree-permission', () => ({
  useTreePermission: () => ({ isTreeActionAllowed: () => true })
}))
jest.mock('@Pimcore/utils/hooks/use-element-visible', () => ({ __esModule: true, default: () => true }))
jest.mock('@Pimcore/components/modal-upload/modal-upload', () => {
  const { Upload } = jest.requireActual('antd')
  return {
    ModalUpload: ({ children }: any) => <Upload.Dragger openFileDialogOnClick={ false }>{children}</Upload.Dragger>
  }
})
jest.mock('../../tree/dnd-upload/dnd-upload-zone', () => {
  const { ModalUploadDragger } = jest.requireActual('@Pimcore/components/modal-upload/components/modal-upload-dragger/modal-upload-dragger')
  return {
    DndUploadZone: ({ children }: any) => <div><ModalUploadDragger>{children}</ModalUploadDragger></div>
  }
})

describe('ListingDropZone layout', () => {
  it('keeps every wrapper between the drop area and the content at the visible height', () => {
    render(<ListingDropZone><div data-testid="grid" /></ListingDropZone>)

    const area = screen.getByTestId('listing-drop-area')
    const wrappers: HTMLElement[] = []
    for (let el = screen.getByTestId('grid').parentElement; el !== null && el !== area; el = el.parentElement) {
      wrappers.push(el)
    }

    expect(wrappers.length).toBeGreaterThan(2)
    // not `display`: antd sets it too, and jsdom resolves conflicting rules by order instead of specificity
    wrappers.forEach((wrapper) => {
      const style = getComputedStyle(wrapper)
      expect({ flex: style.flex, minHeight: style.minHeight }).toEqual({ flex: '1 1 auto', minHeight: '0' })
    })
  })

  it('scrolls the content, not the upload overlay', () => {
    render(<ListingDropZone><div data-testid="grid" /></ListingDropZone>)
    fireEvent.dragEnter(screen.getByTestId('listing-drop-area'), { dataTransfer: { types: ['Files'] } })

    expect(getComputedStyle(screen.getByTestId('grid')).overflow).toBe('auto')
    expect(getComputedStyle(screen.getByTestId('listing-drop-overlay')).overflow).not.toBe('auto')
    expect(getComputedStyle(screen.getByTestId('listing-drop-overlay').parentElement!).overflow).not.toBe('auto')
  })
})
