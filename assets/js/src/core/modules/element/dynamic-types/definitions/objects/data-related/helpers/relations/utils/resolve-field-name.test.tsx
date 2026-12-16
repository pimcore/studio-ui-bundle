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
import { useResolvedFieldName } from './resolve-field-name'

let mockColumns: Record<string, Record<string, unknown>>
jest.mock('@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/use-selected-columns', () => ({
  useSelectedColumns: () => ({ decodeColumnIdentifier: (id: string) => mockColumns[id] })
}))

const resolve = (columnId: string | undefined, fallback?: string | null): string | undefined =>
  renderHook(() => useResolvedFieldName(columnId, fallback)).result.current

describe('useResolvedFieldName', () => {
  beforeEach(() => {
    mockColumns = {
      related: { key: 'related', type: 'dataobject.adapter', localizable: false },
      localizedRelated: { key: 'localizedRelated', type: 'dataobject.adapter', localizable: true },
      brick: { key: 'bricks~Engine~parts', type: 'dataobject.objectbrick', localizable: false, config: { field: 'bricks', objectBrick: 'Engine', attribute: 'parts' } },
      localizedBrick: { key: 'x', type: 'dataobject.objectbrick', localizable: true, config: { field: 'bricks', objectBrick: 'Engine', attribute: 'parts' } },
      incompleteBrick: { key: 'y', type: 'dataobject.objectbrick', localizable: false, config: { field: 'bricks', objectBrick: '' } },
      noConfigBrick: { key: 'z', type: 'dataobject.objectbrick', localizable: false },
      store: { key: 'attributes', type: 'dataobject.classificationstore', localizable: false },
      blankAdapter: { key: '', type: 'dataobject.adapter', localizable: false }
    }
  })

  it.each([
    ['a plain field', 'related', 'related'],
    ['a localized field', 'localizedRelated', 'localizedfields.localizedRelated'],
    ['an object brick attribute, built from its config', 'brick', 'bricks.Engine.parts'],
    ['a localized object brick attribute', 'localizedBrick', 'bricks.Engine.localizedfields.parts']
  ])('names %s in dot notation', (_label, columnId, expected) => {
    expect(resolve(columnId, 'ignored')).toBe(expected)
  })

  it.each([
    ['an object brick column with an incomplete config', 'incompleteBrick'],
    ['an object brick column without config', 'noConfigBrick'],
    ['a column type without a backend resolver', 'store'],
    ['an adapter column without a key', 'blankAdapter']
  ])('has no name for %s, ignoring the fallback', (_label, columnId) => {
    expect(resolve(columnId, 'fallback')).toBeUndefined()
  })

  it('uses the fallback when there is no column, or the column is unknown', () => {
    expect(resolve(undefined, 'related')).toBe('related')
    expect(resolve('unknown', 'related')).toBe('related')
  })

  it.each([undefined, null, ''])('has no name for a missing column and a %p fallback', (fallback) => {
    expect(resolve(undefined, fallback)).toBeUndefined()
  })
})
