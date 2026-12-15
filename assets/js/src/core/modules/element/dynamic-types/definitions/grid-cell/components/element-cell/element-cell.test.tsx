/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */
import React from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { buildGridCellProps, renderGridCell, type GridCellPropsOptions } from '@test-utils/grid-cell'
import { IsElementSelectorContext } from '@Pimcore/modules/element/element-selector/provider/is-element-selector-listing/is-element-selector-listing-provider'
import { ElementCell } from './element-cell'

// The edit-mode hook and the Studio input stay real; only the barrel around them is bypassed.
jest.mock('@sdk/components', () => ({
  useEditMode: jest.requireActual('@Pimcore/components/grid/edit-mode/use-edit-mode').useEditMode,
  Input: jest.requireActual('@Pimcore/components/input/input').Input
}))

// element-helper stays real; these are the app-level singletons it imports at module load.
jest.mock('@Pimcore/app/router/router', () => ({ baseUrl: '/' }))
jest.mock('@Pimcore/app/depency-injection', () => ({ container: { get: jest.fn() } }))

interface CapturedDroppable {
  disabled: boolean
  isValidContext: (info: { type: string, data: Record<string, unknown> }) => boolean
  onDrop: (info: { type: string, data: Record<string, unknown> }) => void
}

let droppable: CapturedDroppable
jest.mock('@Pimcore/components/drag-and-drop/droppable', () => ({
  Droppable: ({ children, ...props }: CapturedDroppable & { children: React.ReactNode }) => {
    droppable = props
    return <div data-testid="droppable">{children}</div>
  }
}))

jest.mock('@Pimcore/components/drag-and-drop/hooks/use-droppable', () => ({
  useDroppable: () => ({ getStateClasses: () => [] })
}))

jest.mock('@Pimcore/components/element-tag/element-tag', () => ({
  ElementTag: ({ path, elementType, id, published, closeIcon, onClose }: {
    path: string
    elementType?: string
    id?: number
    published?: boolean
    closeIcon: boolean
    onClose: () => void
  }) => (
    <div
      data-element-type={ elementType ?? '' }
      data-id={ id ?? '' }
      data-published={ String(published) }
      data-testid="element-tag"
    >
      {path}
      {closeIcon && (
        <button
          onClick={ onClose }
          type="button"
        >clear</button>
      )}
    </div>
  )
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: ({ value }: { value: string }) => <span data-testid={ `icon-${value}` } />
}))

const assetReference = { id: 5, type: 'asset', fullPath: '/images/a.jpg', isPublished: null }

const renderElementCell = (options: GridCellPropsOptions, renderOptions: { editMode?: boolean, inElementSelector?: boolean } = {}): ReturnType<typeof renderGridCell> => {
  const cell = <ElementCell { ...buildGridCellProps(options) } />

  return renderGridCell(
    renderOptions.inElementSelector === true
      ? <IsElementSelectorContext.Provider value={ { isElementSelector: true } }>{cell}</IsElementSelectorContext.Provider>
      : cell,
    { editMode: renderOptions.editMode }
  )
}

const tag = (): HTMLElement => screen.getByTestId('element-tag')

describe('ElementCell', () => {
  describe('displayed element', () => {
    it('shows an element reference value with its type, id and path', () => {
      renderElementCell({ value: { ...assetReference, isPublished: true } })

      expect(tag()).toHaveTextContent('/images/a.jpg')
      expect(tag()).toHaveAttribute('data-element-type', 'asset')
      expect(tag()).toHaveAttribute('data-id', '5')
      expect(tag()).toHaveAttribute('data-published', 'true')
    })

    it('maps the legacy "object" type of a reference to data-object', () => {
      renderElementCell({ value: { id: 7, type: 'object', fullPath: '/products/p1' } })

      expect(tag()).toHaveAttribute('data-element-type', 'data-object')
    })

    it('reads a plain path value with the row data id and the first allowed type', () => {
      renderElementCell({
        value: '/docs/home',
        rowOriginal: { data: { id: 12 } },
        meta: { config: { allowedTypes: ['document'] } }
      })

      expect(tag()).toHaveTextContent('/docs/home')
      expect(tag()).toHaveAttribute('data-element-type', 'document')
      expect(tag()).toHaveAttribute('data-id', '12')
    })

    it('prefers the full path from the row data', () => {
      renderElementCell({ value: 'ignored', rowOriginal: { id: 3, data: { fullPath: '/from/row' } } })

      expect(tag()).toHaveTextContent('/from/row')
      expect(tag()).toHaveAttribute('data-id', '3')
    })

    it.each([
      ['filename', { path: '/assets/', filename: 'pic.png' }, '/assets/pic.png'],
      ['key', { path: '/objects/', key: 'car' }, '/objects/car']
    ])('builds the path from the row data path and %s', (_label, data, expected) => {
      renderElementCell({ value: null, rowOriginal: { data } })

      expect(tag()).toHaveTextContent(expected)
    })

    it('defaults to data-object when the column restricts nothing', () => {
      renderElementCell({ value: '/x', meta: { config: {} } })

      expect(tag()).toHaveAttribute('data-element-type', 'data-object')
    })

    it('uses the column\'s own element info resolver', () => {
      renderElementCell({
        value: 'ignored',
        rowOriginal: { id: 8, path: '/custom' },
        meta: {
          config: {
            getElementInfo: (props: { row: { original: { id: number, path: string } } }) => ({
              id: props.row.original.id,
              fullPath: props.row.original.path,
              elementType: 'asset'
            })
          }
        }
      })

      expect(tag()).toHaveTextContent('/custom')
      expect(tag()).toHaveAttribute('data-id', '8')
    })

    it('hides the tag when the resolver reports no path at all', () => {
      renderElementCell({ meta: { config: { getElementInfo: () => ({ fullPath: false }) } } })

      expect(screen.queryByTestId('element-tag')).not.toBeInTheDocument()
    })
  })

  describe('clearing', () => {
    it('offers no clear action unless the column is clearable', () => {
      renderElementCell({ value: assetReference })

      expect(screen.queryByRole('button', { name: 'clear' })).not.toBeInTheDocument()
    })

    it('offers no clear action for an empty path', () => {
      renderElementCell({ value: '', meta: { clearable: true } })

      expect(screen.queryByRole('button', { name: 'clear' })).not.toBeInTheDocument()
    })

    it('clears an element reference to null', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: assetReference, meta: { clearable: true }, onUpdateCellData })

      fireEvent.click(screen.getByRole('button', { name: 'clear' }))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: null }))
    })

    it('clears a string-valued cell to an empty string', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: '/x', meta: { clearable: true, config: { expectsStringValue: true } }, onUpdateCellData })

      fireEvent.click(screen.getByRole('button', { name: 'clear' }))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: '' }))
    })
  })

  describe('drop target', () => {
    const dropped = { type: 'asset', data: { id: 9, fullPath: '/images/new.jpg', type: 'image', published: false } }

    it('accepts assets, documents and data objects when the column has no config', () => {
      renderElementCell({ value: null, meta: { editable: true } })

      expect(droppable.disabled).toBe(false)
      expect(droppable.isValidContext({ type: 'asset', data: {} })).toBe(true)
      expect(droppable.isValidContext({ type: 'document', data: {} })).toBe(true)
      expect(droppable.isValidContext({ type: 'data-object', data: {} })).toBe(true)
      expect(screen.getByTestId('icon-drop-target')).toBeInTheDocument()
    })

    it('rejects element types the column does not allow', () => {
      renderElementCell({ value: null, meta: { editable: true, config: { allowedTypes: ['document'] } } })

      expect(droppable.isValidContext({ type: 'asset', data: {} })).toBe(false)
      expect(droppable.isValidContext({ type: 'document', data: {} })).toBe(true)
    })

    it('resolves the allowed types per cell', () => {
      const allowedTypes = jest.fn(() => ['asset'])
      renderElementCell({ value: null, meta: { editable: true, config: { allowedTypes } } })

      expect(allowedTypes).toHaveBeenCalled()
      expect(droppable.isValidContext({ type: 'asset', data: {} })).toBe(true)
      expect(droppable.isValidContext({ type: 'document', data: {} })).toBe(false)
    })

    it.each([
      ['a read-only column', { editable: false }],
      ['a column without allowed types', { editable: true, config: { allowedTypes: [] } }]
    ])('is disabled for %s and shows no drop hint', (_label, meta) => {
      renderElementCell({ value: null, meta })

      expect(droppable.disabled).toBe(true)
      expect(droppable.isValidContext({ type: 'asset', data: {} })).toBe(false)
      expect(screen.queryByTestId('icon-drop-target')).not.toBeInTheDocument()
    })

    it('shows no drop hint inside the element selector', () => {
      renderElementCell({ value: null, meta: { editable: true } }, { inElementSelector: true })

      expect(screen.queryByTestId('icon-drop-target')).not.toBeInTheDocument()
    })

    it('stores a dropped element as an element reference with its published state', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: null, columnId: 'image', rowIndex: 2, rowOriginal: { id: 1 }, meta: { editable: true }, onUpdateCellData })

      droppable.onDrop(dropped)

      expect(onUpdateCellData).toHaveBeenCalledWith({
        rowIndex: 2,
        columnId: 'image',
        value: { id: 9, type: 'asset', fullPath: '/images/new.jpg', isPublished: false, subtype: 'image' },
        rowData: { id: 1 }
      })
    })

    it('drops the published state when the column hides it', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: null, meta: { editable: true, showPublishedState: false }, onUpdateCellData })

      droppable.onDrop(dropped)

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({
        value: expect.objectContaining({ isPublished: null })
      }))
    })

    it('stores only the path for a string-valued column', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: null, meta: { editable: true, config: { expectsStringValue: true, allowedTypes: ['asset'] } }, onUpdateCellData })

      droppable.onDrop(dropped)

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: '/images/new.jpg' }))
    })

    // Drop validity defaults `editable` to true, but the write requires the flag to be set
    // explicitly: a column with allowed types and no `editable` flag accepts a drop and then
    // ignores it. No production column combines the two today.
    it('ignores a drop on a column that never set the editable flag', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: null, meta: { config: { allowedTypes: ['asset'] } }, onUpdateCellData })

      expect(droppable.isValidContext({ type: 'asset', data: {} })).toBe(true)
      droppable.onDrop(dropped)

      expect(onUpdateCellData).not.toHaveBeenCalled()
    })
  })

  describe('text input mode', () => {
    const textMeta = { editable: true, config: { allowTextInput: true, expectsStringValue: true } }

    it('edits the path as text, prefilled and focused', () => {
      renderElementCell({ value: '/docs/home', meta: textMeta }, { editMode: true })

      expect(screen.getByRole('textbox')).toHaveValue('/docs/home')
      expect(screen.getByRole('textbox')).toHaveFocus()
      expect(screen.queryByTestId('element-tag')).not.toBeInTheDocument()
    })

    it('prefills an element reference column with the element path', () => {
      renderElementCell({ value: assetReference, meta: { editable: true, config: { allowTextInput: true } } }, { editMode: true })

      expect(screen.getByRole('textbox')).toHaveValue('/images/a.jpg')
    })

    it('saves the typed path on Enter and returns to the tag', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderElementCell({ value: '/docs/home', meta: textMeta, onUpdateCellData }, { editMode: true })

      fireEvent.change(screen.getByRole('textbox'), { target: { value: '/docs/about' } })
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: '/docs/about' }))
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
      expect(screen.getByTestId('element-tag')).toBeInTheDocument()
    })

    it('saves on blur as well', () => {
      const onUpdateCellData = jest.fn()
      renderElementCell({ value: '/docs/home', meta: textMeta, onUpdateCellData }, { editMode: true })

      fireEvent.blur(screen.getByRole('textbox'))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: '/docs/home' }))
    })

    it('does not link the tag to an element id while the path is free text', () => {
      renderElementCell({ value: '/docs/home', rowOriginal: { id: 4 }, meta: textMeta })

      expect(tag()).toHaveAttribute('data-id', '')
    })
  })
})
