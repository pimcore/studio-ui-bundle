/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { findEditableColumnIndex, isColumnEditableForRow, type EditableColumnCandidate } from './editable-column'

const column = (editable?: boolean | ((row: any) => boolean)): EditableColumnCandidate => ({
  columnDef: { meta: editable === undefined ? undefined : { editable } }
})

describe('isColumnEditableForRow', () => {
  it('reads a boolean editable flag', () => {
    expect(isColumnEditableForRow(column(true), {})).toBe(true)
    expect(isColumnEditableForRow(column(false), {})).toBe(false)
    expect(isColumnEditableForRow(column(), {})).toBe(false)
  })

  it('evaluates a per-row editable function', () => {
    const editable = (row: { locked: boolean }): boolean => !row.locked

    expect(isColumnEditableForRow(column(editable), { locked: false })).toBe(true)
    expect(isColumnEditableForRow(column(editable), { locked: true })).toBe(false)
  })
})

describe('findEditableColumnIndex', () => {
  //            0              1             2              3             4
  const columns = [column(false), column(true), column(false), column(true), column()]

  it('finds the next editable column', () => {
    expect(findEditableColumnIndex(columns, {}, 1, 1)).toBe(3)
  })

  it('skips non-editable columns', () => {
    expect(findEditableColumnIndex(columns, {}, 0, 1)).toBe(1)
  })

  it('finds the previous editable column', () => {
    expect(findEditableColumnIndex(columns, {}, 3, -1)).toBe(1)
  })

  it('returns undefined when there is no editable column left in that direction', () => {
    expect(findEditableColumnIndex(columns, {}, 3, 1)).toBeUndefined()
    expect(findEditableColumnIndex(columns, {}, 1, -1)).toBeUndefined()
  })

  it('respects the per-row editable function', () => {
    const perRow = [column((row: { editable: boolean }) => row.editable)]

    expect(findEditableColumnIndex([column(false), ...perRow], { editable: true }, 0, 1)).toBe(1)
    expect(findEditableColumnIndex([column(false), ...perRow], { editable: false }, 0, 1)).toBeUndefined()
  })
})
