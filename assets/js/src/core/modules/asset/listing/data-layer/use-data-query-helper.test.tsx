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
  useData: () => ({ dataLoadingState: 'loaded', setDataLoadingState: mockSetDataLoadingState })
}))

const title = { key: 'title', type: 'metadata.input', group: ['metadata'], locale: 'en', config: ['x'], label: 'Title', width: 200 }
const id = { key: 'id', type: 'system.integer', group: ['system'], locale: null, config: [] }
const filename = { key: 'filename', type: 'system.string', group: ['system'], locale: null, config: ['inherited'] }

const queryHelper = (): ReturnType<typeof useDataQueryHelper> => renderHook(() => useDataQueryHelper()).result.current

describe('useDataQueryHelper (assets)', () => {
  beforeEach(() => {
    mockFolderId = 4
    mockVisibleColumns = []
    mockAvailableColumns = []
  })

  it('requests the grid of the current folder with the visible columns, reduced to what the API takes', () => {
    mockVisibleColumns = [title]

    expect(queryHelper().getArgs()).toEqual({
      body: {
        folderId: 4,
        columns: [{ key: 'title', type: 'metadata.input', group: ['metadata'], locale: 'en', config: ['x'] }]
      }
    })
  })

  it('always requests the system columns, appended after the visible ones without their config', () => {
    mockVisibleColumns = [title]
    mockAvailableColumns = [title, id, filename]

    expect(queryHelper().getArgs().body.columns).toEqual([
      expect.objectContaining({ key: 'title' }),
      { key: 'id', type: 'system.integer', group: ['system'], locale: null, config: [] },
      { key: 'filename', type: 'system.string', group: ['system'], locale: null, config: [] }
    ])
  })

  it('does not request a visible system column twice, and keeps its config', () => {
    mockVisibleColumns = [filename]
    mockAvailableColumns = [id, filename]

    expect(queryHelper().getArgs().body.columns).toEqual([
      expect.objectContaining({ key: 'filename', config: ['inherited'] }),
      expect.objectContaining({ key: 'id' })
    ])
  })

  it('ignores available columns that are not in the system group', () => {
    mockAvailableColumns = [title, { key: 'size', group: 'system' }]

    expect(queryHelper().getArgs().body.columns).toEqual([])
  })

  it('has the required args only once the folder id is known', () => {
    expect(queryHelper().hasRequiredArgs()).toBe(true)

    mockFolderId = undefined
    expect(queryHelper().hasRequiredArgs()).toBe(false)
  })

  it('passes the data loading state through', () => {
    const helper = queryHelper()

    expect(helper.dataLoadingState).toBe('loaded')
    expect(helper.setDataLoadingState).toBe(mockSetDataLoadingState)
  })
})
