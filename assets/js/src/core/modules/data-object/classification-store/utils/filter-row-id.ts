/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isObject } from 'lodash'
import { isNonEmptyString } from '@Pimcore/utils/type-utils'
import { uuid } from '@Pimcore/utils/uuid'

/**
 * The identity a classification store filter row is reconciled by, which is React's business and
 * nothing else's.
 *
 * Every other filter row is told apart by its id, but all rows of one classification store column
 * carry the column's key as their id, so the panel keys them by their configuration - the scope
 * included, because "any group" and "all groups" are two rows of one key that would otherwise
 * share a key. Changing a setting of a row then makes it a different row to React, which tears
 * the editor down and builds a fresh one: an editor holding what it shows in state of its own
 * (the relation filter) loses the selection while the filter still carries the ids.
 *
 * So a row is given an identity when it is created and stored with it, and no setting of the row
 * touches it. Which rows are the SAME FILTER is a different question and stays where it is -
 * `filterSlotId` and `isSameKeySlot` read the configuration and never this.
 */
export const newFilterRowId = (): string => uuid()

/**
 * The identity a row's configuration carries, or null for a row stored before rows carried one -
 * such a row falls back to being keyed by its configuration, exactly as before.
 */
export const filterRowIdOf = (config: unknown): string | null => {
  const rowId = isObject(config) ? (config as { rowId?: unknown }).rowId : undefined

  return isNonEmptyString(rowId) ? rowId : null
}
