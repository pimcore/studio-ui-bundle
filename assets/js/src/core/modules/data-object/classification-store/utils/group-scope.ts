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

/**
 * Which groups a classification store filter row reads its key in, where the key is assigned to
 * several: `any` matches when one group's value matches, `all` when every group that holds a value
 * matches. A row that declares no scope reads the one group its configuration names.
 */
export type ClassificationStoreGroupScope = 'any' | 'all'

/** The scopes offered on a row, in the order the selector lists them. */
export const GROUP_SCOPES: readonly ClassificationStoreGroupScope[] = ['any', 'all']

/**
 * The scope a row's configuration declares, or null where it reads one group only.
 *
 * A scoped row still carries `groupId`, but as the anchor the picker listed the key under rather
 * than as a narrowing - this member is the only thing that says which of the two it is. Read off an
 * object only, and only for a value the type names: the backend may serialize an unresolved config
 * as `false` or as an array, and a stored string it does not know is not a scope.
 */
export const groupScopeOf = (config: unknown): ClassificationStoreGroupScope | null => {
  const scope = isObject(config) ? (config as { groupScope?: unknown }).groupScope : undefined

  return scope === 'any' || scope === 'all' ? scope : null
}
