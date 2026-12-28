/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isFunction } from 'lodash'

export interface EditableColumnCandidate {
  columnDef: {
    meta?: {
      editable?: boolean | ((row: any) => boolean)
    }
  }
}

export const isColumnEditableForRow = (column: EditableColumnCandidate, rowData: unknown): boolean => {
  const editable = column.columnDef.meta?.editable

  if (isFunction(editable)) {
    return Boolean(editable(rowData))
  }

  return editable === true
}

/**
 * The index of the closest editable column before/after `fromIndex`, or undefined when there is none.
 */
export const findEditableColumnIndex = (
  columns: EditableColumnCandidate[],
  rowData: unknown,
  fromIndex: number,
  direction: 1 | -1
): number | undefined => {
  for (let index = fromIndex + direction; index >= 0 && index < columns.length; index += direction) {
    if (isColumnEditableForRow(columns[index], rowData)) {
      return index
    }
  }

  return undefined
}
