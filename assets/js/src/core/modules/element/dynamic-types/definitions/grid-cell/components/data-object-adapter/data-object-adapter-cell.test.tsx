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
import { screen } from '@testing-library/react'
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'
import { DataObjectAdapterCell } from './data-object-adapter-cell'

// grid.tsx pulls the antd table styles (untranspiled ESM); the cell only needs the edit-mode hook from it.
jest.mock('@Pimcore/components/grid/grid', () => ({
  useEditMode: jest.requireActual('@Pimcore/components/grid/edit-mode/use-edit-mode').useEditMode
}))

let registeredTypes: string[] = []
const mockGetGridCellDefinition = jest.fn()
jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({
    hasDynamicType: (type: string) => registeredTypes.includes(type),
    getDynamicType: () => ({ getGridCellDefinition: mockGetGridCellDefinition })
  })
}))

let decodedColumn: Record<string, any> | undefined
jest.mock('@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/use-selected-columns', () => ({
  useSelectedColumns: () => ({ decodeColumnIdentifier: () => decodedColumn })
}))

let currentLanguage = 'en'
jest.mock('@Pimcore/components/language-selection/provider/use-language-selection', () => ({
  useLanguageSelection: () => ({ currentLanguage })
}))

jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/relations/utils/resolve-field-name', () => ({
  useResolvedFieldName: (columnId: string) => `resolved.${columnId}`
}))

jest.mock('./types/default-mode-cell', () => ({
  DefaultModeCell: () => <div data-testid="default-mode-cell" />
}))
jest.mock('./types/edit-modal-mode-cell', () => ({
  EditModalCell: () => <div data-testid="edit-modal-cell" />
}))
jest.mock('./types/column-meta-cell', () => ({
  ColumnMetaCell: () => <div data-testid="column-meta-cell" />
}))

jest.mock('@Pimcore/components/inheritance-overlay/inheritance-overlay', () => ({
  InheritanceOverlay: ({ children }: { children: React.ReactNode }) => <div data-testid="inheritance-overlay">{children}</div>
}))
jest.mock('@Pimcore/modules/data-object/components/inheritance-button', () => ({
  InheritanceButton: ({ objectId }: { objectId: number }) => <button type="button">{`inherited from ${objectId}`}</button>
}))

interface ApiColumn {
  key: string
  locale?: string | null
  inheritance?: { inherited: boolean, objectId?: number }
  additionalAttributes?: Record<string, unknown>
}

interface AdapterCellOptions {
  type?: unknown
  dataObjectConfig?: unknown
  apiColumns?: ApiColumn[]
  editMode?: boolean
  columnId?: string
}

// `type` and `dataObjectConfig` use presence checks, not parameter defaults, so a test can pass an explicit undefined.
const renderAdapterCell = (options: AdapterCellOptions = {}): ReturnType<typeof renderGridCell> => {
  const { apiColumns = [], editMode = false, columnId = 'title' } = options
  const type = 'type' in options ? options.type : 'input'
  const dataObjectConfig = 'dataObjectConfig' in options ? options.dataObjectConfig : { fieldDefinition: { name: 'title' } }

  return renderGridCell(
    <DataObjectAdapterCell { ...buildGridCellProps({
      columnId,
      meta: { config: { dataObjectType: type, dataObjectConfig } },
      rowOriginal: { id: 1, '__api-data': { columns: apiColumns } }
    }) }
    />,
    { editMode }
  )
}

const inheritedFrom = (objectId: number): ApiColumn['inheritance'] => ({ inherited: true, objectId })

describe('DataObjectAdapterCell', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    registeredTypes = ['input', 'select']
    decodedColumn = { key: 'title', type: 'dataobject.input' }
    currentLanguage = 'en'
    mockGetGridCellDefinition.mockReturnValue({ mode: 'default' })
  })

  describe('type support', () => {
    it.each([
      ['a missing type', undefined],
      ['a non-string type', 42],
      ['an unregistered type', 'geopoint']
    ])('warns about %s instead of rendering', (_label, type) => {
      renderAdapterCell({ type })

      expect(screen.getByText(`type ${String(type)} not supported`)).toBeInTheDocument()
      expect(mockGetGridCellDefinition).not.toHaveBeenCalled()
    })

    it('refuses a config that is not an object', () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      expect(() => renderAdapterCell({ dataObjectConfig: 'broken' })).toThrow('Invalid data object config')

      errorSpy.mockRestore()
    })
  })

  describe('cell definition', () => {
    it('asks the data type for its grid cell with the field definition and the resolved field name', () => {
      renderAdapterCell({ dataObjectConfig: { fieldDefinition: { name: 'title', mandatory: true } }, columnId: 'title' })

      expect(mockGetGridCellDefinition).toHaveBeenCalledWith({
        cellProps: expect.objectContaining({ column: expect.objectContaining({ id: 'title' }) }),
        objectProps: { name: 'title', mandatory: true, combinedFieldName: 'resolved.title' }
      })
    })

    it('copes with a config without a field definition', () => {
      renderAdapterCell({ dataObjectConfig: undefined })

      expect(mockGetGridCellDefinition).toHaveBeenCalledWith(expect.objectContaining({
        objectProps: { combinedFieldName: 'resolved.title' }
      }))
    })

    it.each([
      ['default', 'default-mode-cell'],
      ['edit-modal', 'edit-modal-cell'],
      ['column-meta', 'column-meta-cell']
    ])('renders the %s mode', (mode, testId) => {
      mockGetGridCellDefinition.mockReturnValue({ mode })

      renderAdapterCell()

      expect(screen.getByTestId(testId)).toBeInTheDocument()
    })

    it('refuses an unknown mode', () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
      mockGetGridCellDefinition.mockReturnValue({ mode: 'something-else' })

      expect(() => renderAdapterCell()).toThrow('Invalid cell definition')

      errorSpy.mockRestore()
    })
  })

  describe('inheritance overlay', () => {
    it('marks a value inherited from a parent object', () => {
      renderAdapterCell({ apiColumns: [{ key: 'title', inheritance: inheritedFrom(77) }] })

      expect(screen.getByTestId('inheritance-overlay')).toContainElement(screen.getByTestId('default-mode-cell'))
      expect(screen.getByRole('button', { name: 'inherited from 77' })).toBeInTheDocument()
    })

    it('leaves an own value unmarked', () => {
      renderAdapterCell({ apiColumns: [{ key: 'title', inheritance: { inherited: false } }] })

      expect(screen.queryByTestId('inheritance-overlay')).not.toBeInTheDocument()
    })

    it('needs the parent object id to mark a value', () => {
      renderAdapterCell({ apiColumns: [{ key: 'title', inheritance: { inherited: true } }] })

      expect(screen.queryByTestId('inheritance-overlay')).not.toBeInTheDocument()
    })

    it('drops the mark while the cell is being edited', () => {
      renderAdapterCell({ apiColumns: [{ key: 'title', inheritance: inheritedFrom(77) }], editMode: true })

      expect(screen.queryByTestId('inheritance-overlay')).not.toBeInTheDocument()
    })

    it('ignores the api data of other columns', () => {
      renderAdapterCell({ apiColumns: [{ key: 'description', inheritance: inheritedFrom(77) }] })

      expect(screen.queryByTestId('inheritance-overlay')).not.toBeInTheDocument()
    })

    it('marks column-meta cells as well, but never edit-modal cells', () => {
      mockGetGridCellDefinition.mockReturnValue({ mode: 'column-meta' })
      const { unmount } = renderAdapterCell({ apiColumns: [{ key: 'title', inheritance: inheritedFrom(77) }] })
      expect(screen.getByTestId('inheritance-overlay')).toBeInTheDocument()
      unmount()

      mockGetGridCellDefinition.mockReturnValue({ mode: 'edit-modal' })
      renderAdapterCell({ apiColumns: [{ key: 'title', inheritance: inheritedFrom(77) }] })
      expect(screen.queryByTestId('inheritance-overlay')).not.toBeInTheDocument()
    })

    describe('localized columns', () => {
      it('matches the api data of the column\'s own locale', () => {
        decodedColumn = { key: 'title', type: 'dataobject.input', localizable: true, locale: 'de' }

        renderAdapterCell({
          apiColumns: [
            { key: 'title', locale: 'en', inheritance: { inherited: false } },
            { key: 'title', locale: 'de', inheritance: inheritedFrom(5) }
          ]
        })

        expect(screen.getByRole('button', { name: 'inherited from 5' })).toBeInTheDocument()
      })

      it('follows the selected language when the column has no fixed locale', () => {
        decodedColumn = { key: 'title', type: 'dataobject.input', localizable: true, locale: null }
        currentLanguage = 'fr'

        renderAdapterCell({
          apiColumns: [
            { key: 'title', locale: 'en', inheritance: inheritedFrom(1) },
            { key: 'title', locale: 'fr', inheritance: inheritedFrom(2) }
          ]
        })

        expect(screen.getByRole('button', { name: 'inherited from 2' })).toBeInTheDocument()
      })
    })

    describe('classification store columns', () => {
      const storeColumn = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
        key: 'attributes',
        type: 'dataobject.classificationstore',
        config: { groupId: 3, keyId: 11, fieldDefinition: { name: 'color' }, variant: null },
        ...overrides
      })

      const storeApiColumn = (key: string, objectId: number, overrides: Partial<ApiColumn> = {}): ApiColumn => ({
        key,
        additionalAttributes: { groupId: 3, keyId: 11 },
        inheritance: inheritedFrom(objectId),
        ...overrides
      })

      it('matches the api data of the same group and key', () => {
        decodedColumn = storeColumn()

        renderAdapterCell({
          apiColumns: [
            storeApiColumn('attributes.color', 8, { additionalAttributes: { groupId: 3, keyId: 12 } }),
            storeApiColumn('attributes.color', 9)
          ]
        })

        expect(screen.getByRole('button', { name: 'inherited from 9' })).toBeInTheDocument()
      })

      it('tells the variants of a multi-value key apart', () => {
        decodedColumn = storeColumn({ config: { groupId: 3, keyId: 11, fieldDefinition: { name: 'color' }, variant: 'large' } })

        renderAdapterCell({
          apiColumns: [
            storeApiColumn('attributes.color', 1),
            storeApiColumn('attributes.color#small', 2),
            storeApiColumn('attributes.color#large', 3)
          ]
        })

        expect(screen.getByRole('button', { name: 'inherited from 3' })).toBeInTheDocument()
      })

      it('keeps the default slot apart from the variants', () => {
        decodedColumn = storeColumn()

        renderAdapterCell({
          apiColumns: [
            storeApiColumn('attributes.color#large', 3),
            storeApiColumn('attributes.color', 1, { inheritance: { inherited: false } })
          ]
        })

        expect(screen.queryByTestId('inheritance-overlay')).not.toBeInTheDocument()
      })

      it('matches localized store values by locale as well', () => {
        decodedColumn = storeColumn({ localizable: true, locale: 'de' })

        renderAdapterCell({
          apiColumns: [
            storeApiColumn('attributes.color', 1, { locale: 'en' }),
            storeApiColumn('attributes.color', 2, { locale: 'de' })
          ]
        })

        expect(screen.getByRole('button', { name: 'inherited from 2' })).toBeInTheDocument()
      })
    })
  })
})
