/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { renderHook } from '@testing-library/react'
import { useDataQueryHelper } from './use-data-query-helper'

let mockFolderId: number | undefined
let mockVisibleColumns: Array<Record<string, unknown>>
let mockAvailableColumns: Array<Record<string, unknown>>
let mockSelectedClass: { id: string } | undefined
const mockSetDataLoadingState = jest.fn()

jest.mock('@Pimcore/modules/element/listing/abstract/settings/use-settings', () => ({
  useSettings: () => ({ useElementId: () => ({ getId: () => mockFolderId }) })
}))
jest.mock('@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/use-selected-columns', () => ({
  useSelectedColumns: () => ({ visibleColumns: mockVisibleColumns })
}))
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/use-available-columns', () => ({
  useAvailableColumns: () => ({ availableColumns: mockAvailableColumns })
}))
jest.mock('@Pimcore/modules/element/listing/abstract/data-layer/provider/data/use-data', () => ({
  useData: () => ({ dataLoadingState: 'initial', setDataLoadingState: mockSetDataLoadingState })
}))
jest.mock('../../decorator/class-definition-selection/context-layer/provider/use-class-definition-selection', () => ({
  useClassDefinitionSelection: () => ({ selectedClassDefinition: mockSelectedClass })
}))
jest.mock('@Pimcore/components/language-selection', () => ({
  useLanguageSelection: () => ({ currentLanguage: 'de' })
}))
jest.mock('@Pimcore/app/config/app-config', () => ({ appConfig: { defaultPageSize: 25 } }))

const helper = (): ReturnType<typeof useDataQueryHelper> => renderHook(() => useDataQueryHelper()).result.current
const columns = (): Array<Record<string, unknown>> => helper().getArgs().body.columns as unknown as Array<Record<string, unknown>>

const nameColumn = { key: 'name', type: 'input', localizable: true, locale: null, group: ['Product'], config: ['c'] }

describe('useDataQueryHelper (data objects)', () => {
  beforeEach(() => {
    mockFolderId = 4
    mockVisibleColumns = []
    mockAvailableColumns = []
    mockSelectedClass = { id: 'CAR' }
  })

  it('requests the grid of the selected class in the current folder, first page, with descendants', () => {
    mockVisibleColumns = [{ ...nameColumn, localizable: false }]

    expect(helper().getArgs()).toEqual({
      classId: 'CAR',
      body: {
        folderId: 4,
        columns: [{ key: 'name', type: 'input', locale: undefined, group: ['Product'], config: ['c'] }],
        filters: { includeDescendants: true, page: 1, pageSize: 25 }
      }
    })
  })

  describe('locale of a localizable column', () => {
    it.each([
      ['its own locale', 'en', 'en'],
      ['the current language without one', null, 'de'],
      ['no locale for "default"', 'default', null]
    ])('is %s', (_label, locale, expected) => {
      mockVisibleColumns = [{ ...nameColumn, locale }]

      expect(columns()[0].locale).toBe(expected)
    })
  })

  describe('an advanced column', () => {
    const advanced = (meta: Record<string, unknown> | undefined): Record<string, unknown> => ({
      key: 'advanced',
      type: 'dataobject.advanced',
      localizable: false,
      config: ['ignored'],
      originalApiDefinition: { __meta: meta }
    })

    it('is sent with its per-instance id and its advanced column config', () => {
      mockVisibleColumns = [advanced({ uniqueId: 'adv-1', advancedColumnConfig: { title: 'Sum' } })]

      expect(columns()[0]).toEqual(expect.objectContaining({ key: 'adv-1', config: { title: 'Sum' } }))
    })

    it('falls back to the column key and config without that meta', () => {
      mockVisibleColumns = [advanced(undefined)]

      expect(columns()[0]).toEqual(expect.objectContaining({ key: 'advanced', config: ['ignored'] }))
    })
  })

  it('always requests the system columns once, after the visible ones and without their config', () => {
    mockVisibleColumns = [{ key: 'id', type: 'system.id', localizable: false, group: ['system'], config: ['own'] }]
    mockAvailableColumns = [
      { key: 'id', type: 'system.id', group: ['system'], locale: null },
      { key: 'key', type: 'system.string', group: ['system'], locale: null },
      { key: 'name', type: 'input', group: ['Product'] }
    ]

    expect(columns()).toEqual([
      expect.objectContaining({ key: 'id', config: ['own'] }),
      { key: 'key', type: 'system.string', locale: null, group: ['system'], config: [] }
    ])
  })

  it('throws without a selected class', () => {
    mockSelectedClass = undefined

    expect(() => helper().getArgs()).toThrow('No class definition selected')
  })

  // hasRequiredArgs() builds the args first, so without a class it throws instead of answering
  // false, and with one it is always true. The folder listing only reaches the data layer once a
  // class is selected; the listings without that guard use the search module's helper.
  it('throws instead of answering "no" when no class is selected', () => {
    mockSelectedClass = undefined

    expect(() => helper().hasRequiredArgs()).toThrow('No class definition selected')
  })

  it('always has its required args once a class is selected, even without a folder', () => {
    mockFolderId = undefined

    expect(helper().hasRequiredArgs()).toBe(true)
  })

  it('passes the data loading state through', () => {
    const result = helper()

    expect(result.dataLoadingState).toBe('initial')
    expect(result.setDataLoadingState).toBe(mockSetDataLoadingState)
  })
})
