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
import { groupPrefixedLabel } from './group-prefixed-label'
import { variantColumnSuffix } from './variant-column'

/**
 * The name of a classification store filter row, built from its stored configuration alone.
 *
 * Two sites need it and they must agree: the picker, which creates the row, and the row itself,
 * whose group-scope selector renames it when the scope changes. Everything it reads is in the
 * configuration, which is also what a reloaded filter is restored from, so the name survives.
 */
export const classificationStoreFilterLabel = (config: unknown, t: (key: string) => string): string => {
  // the backend may serialize an unresolved config as `false` or as an array, so it is read off an object only
  const rowConfig = isObject(config)
    ? config as { variant?: string | null, fieldDefinition?: { title?: unknown } }
    : undefined

  return groupPrefixedLabel(config, String(rowConfig?.fieldDefinition?.title), t) + variantColumnSuffix({ config: rowConfig })
}
