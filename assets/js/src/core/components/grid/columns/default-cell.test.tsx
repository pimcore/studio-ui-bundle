/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

const mockHandleArrowNavigation = jest.fn()
jest.mock('../keyboard-navigation/use-keyboard-navigation', () => ({
  useKeyboardNavigation: () => ({ handleArrowNavigation: mockHandleArrowNavigation })
}))

// renderer registry: a cell renderer per dynamic type id, controlled per test
let cellRenderers: Record<string, ((props: unknown) => React.JSX.Element) | undefined> = {}
jest.mock('@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver', () => ({
  useDynamicTypeResolver: () => ({
    getComponentRenderer: ({ dynamicTypeIds }: { dynamicTypeIds: string[] }) => ({
      ComponentRenderer: cellRenderers[dynamicTypeIds[0]] ?? null
    })
  })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockTrackError(...args),
  GeneralError: class {
    readonly message: string
    constructor (message: string) {
      this.message = message
    }
  }
}))

jest.mock('@Pimcore/components/tooltip/tooltip', () => ({
  Tooltip: ({ title, children }: { title: string, children: React.ReactNode }) => (
    <div data-testid={ `tooltip-${title}` }>{children}</div>
  )
}))

// eslint-disable-next-line import/first
import React, { useContext } from 'react'
// eslint-disable-next-line import/first
import { fireEvent, render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { DefaultCell, type DefaultCellProps } from './default-cell'
// eslint-disable-next-line import/first
import { EditableCellContext } from '../edit-mode/editable-cell-context'

interface CellOverrides {
  meta?: Record<string, unknown>
  value?: unknown
  rowOriginal?: Record<string, unknown>
  onUpdateCellData?: (() => void) | undefined
  active?: boolean
  modified?: boolean
  onFocus?: (context: unknown) => void
}

const buildProps = ({ meta = {}, value = 'cell value', rowOriginal = {}, onUpdateCellData, active, modified, onFocus }: CellOverrides = {}): DefaultCellProps => ({
  column: {
    id: 'name',
    getIndex: () => 2,
    columnDef: { meta: { type: 'text', editable: false, ...meta } }
  },
  row: { index: 4, original: rowOriginal, getIsSelected: () => false },
  table: { options: { meta: { onUpdateCellData } } },
  getValue: () => value,
  active,
  modified,
  onFocus
} as unknown as DefaultCellProps)

// a cell renderer that exposes the received value and the edit-mode state; the renderer is
// invoked as a plain function, so the context consumer must be an element of its own that
// mounts inside the cell's EditableCellContextProvider (as the real grid cells do)
const TextCellContent = (props: { getValue: () => string }): React.JSX.Element => {
  const { isInEditMode } = useContext(EditableCellContext)
  return <span data-testid="text-cell">{String(props.getValue())}{isInEditMode ? ' [editing]' : ''}</span>
}

const TextCell = (props: unknown): React.JSX.Element => <TextCellContent { ...props as { getValue: () => string } } />

const renderCell = (props: DefaultCellProps): ReturnType<typeof render> => render(<DefaultCell { ...props } />)

const cell = (): HTMLElement => screen.getByRole('button')

describe('DefaultCell', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    cellRenderers = { text: TextCell }
  })

  describe('renderer resolution', () => {
    it('renders the cell through the renderer of its column type', () => {
      renderCell(buildProps({ value: 'Articles' }))

      expect(screen.getByTestId('text-cell')).toHaveTextContent('Articles')
      expect(cell()).toHaveAttribute('data-grid-column', '2')
      expect(cell()).toHaveAttribute('data-grid-row', '4')
    })

    it('falls back to the input renderer for an unknown type', () => {
      cellRenderers = { input: () => <span data-testid="input-cell" /> }
      renderCell(buildProps({ meta: { type: 'something-custom' } }))

      expect(screen.getByTestId('input-cell')).toBeInTheDocument()
    })

    it('says so when no renderer exists at all', () => {
      cellRenderers = {}
      renderCell(buildProps())

      expect(screen.getByText('Cell type not supported')).toBeInTheDocument()
    })

    it('treats a missing type as text', () => {
      renderCell(buildProps({ meta: { type: undefined } }))

      expect(screen.getByTestId('text-cell')).toBeInTheDocument()
    })
  })

  describe('function meta properties are evaluated per row', () => {
    it('resolves the cell type from the row', () => {
      cellRenderers = { special: () => <span data-testid="special-cell" /> }
      renderCell(buildProps({
        rowOriginal: { kind: 'special' },
        meta: { type: (row: { kind: string }) => row.kind }
      }))

      expect(screen.getByTestId('special-cell')).toBeInTheDocument()
    })

    it('resolves editability from the row', () => {
      renderCell(buildProps({
        rowOriginal: { locked: true },
        meta: { editable: (row: { locked: boolean }) => !row.locked },
        onUpdateCellData: jest.fn()
      }))

      fireEvent.doubleClick(cell())

      expect(screen.getByTestId('text-cell')).not.toHaveTextContent('[editing]')
    })

    it('resolves the tooltip from the row', () => {
      renderCell(buildProps({
        rowOriginal: { hint: 'from the row' },
        meta: { tooltip: (row: { hint: string }) => row.hint }
      }))

      expect(screen.getByTestId('tooltip-from the row')).toBeInTheDocument()
    })
  })

  describe('tooltip', () => {
    it('wraps the cell when the column defines one', () => {
      renderCell(buildProps({ meta: { tooltip: 'column hint' } }))

      expect(screen.getByTestId('tooltip-column hint')).toBeInTheDocument()
    })

    it('renders bare without one', () => {
      renderCell(buildProps())

      expect(screen.queryByTestId(/^tooltip-/)).not.toBeInTheDocument()
    })
  })

  describe('state classes', () => {
    it('marks the active and modified states', () => {
      renderCell(buildProps({ active: true, modified: true }))

      expect(cell().className).toContain('default-cell--active')
      expect(cell().className).toContain('default-cell--modified')
    })

    it('carries neither by default', () => {
      renderCell(buildProps())

      expect(cell().className).not.toContain('default-cell--active')
      expect(cell().className).not.toContain('default-cell--modified')
    })
  })

  describe('edit mode', () => {
    it('enters edit mode on double click when the column is editable', () => {
      renderCell(buildProps({ meta: { editable: true }, onUpdateCellData: jest.fn() }))

      fireEvent.doubleClick(cell())

      expect(screen.getByTestId('text-cell')).toHaveTextContent('[editing]')
      expect(cell().className).toContain('default-cell--edit-mode')
      expect(mockTrackError).not.toHaveBeenCalled()
    })

    it('ignores double clicks on a read-only column', () => {
      renderCell(buildProps())

      fireEvent.doubleClick(cell())

      expect(screen.getByTestId('text-cell')).not.toHaveTextContent('[editing]')
    })

    it('enters edit mode on Enter and leaves it on Escape', () => {
      renderCell(buildProps({ meta: { editable: true }, onUpdateCellData: jest.fn() }))

      fireEvent.keyDown(cell(), { key: 'Enter' })
      expect(screen.getByTestId('text-cell')).toHaveTextContent('[editing]')

      fireEvent.keyDown(cell(), { key: 'Escape' })
      expect(screen.getByTestId('text-cell')).not.toHaveTextContent('[editing]')
    })

    it('reports a configuration error when an editable grid has no update handler', () => {
      renderCell(buildProps({ meta: { editable: true }, onUpdateCellData: undefined }))

      fireEvent.doubleClick(cell())

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({
        message: 'onUpdateCellData is required when using editable cells'
      }))
    })
  })

  describe('keyboard navigation and focus', () => {
    it('hands key strokes to the arrow navigation while the cell itself is focused', () => {
      renderCell(buildProps())

      cell().focus()
      fireEvent.keyDown(cell(), { key: 'ArrowDown' })

      expect(mockHandleArrowNavigation).toHaveBeenCalled()
    })

    it('reports its coordinates when focused', () => {
      const onFocus = jest.fn()
      renderCell(buildProps({ onFocus }))

      fireEvent.focus(cell())

      expect(onFocus).toHaveBeenCalledWith({ rowIndex: 4, columnIndex: 2, columnId: 'name' })
    })
  })
})
