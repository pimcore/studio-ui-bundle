/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isNonEmptyString } from '@Pimcore/utils/type-utils'

export interface KeyLabelKey {
  name: string
  title?: string | null
  /** Whether `title` came from a stored label row, the only case in which it is already in the
   *  requested language. Absent on a payload that predates the flag, which reads as not stored. */
  titleTranslated?: boolean
}

/** Label of a classification store key: the title the layout carries for it, or its name when none is set. */
export const getKeyLabel = (key: KeyLabelKey): string => {
  return isNonEmptyString(key.title) ? key.title : key.name
}

/** Heading of a group or sub group: the title the backend resolved for it, or its name when it carries none. */
export const getLevelHeading = (level: KeyLabelKey): string => {
  return isNonEmptyString(level.title) ? level.title : level.name
}

/**
 * Whether the heading is already written in the requested language.
 *
 * Only a stored label row is, and only where that row is what the heading reads from: a title
 * that fell back to the technical name is in no language at all, so the caller still has to put
 * it through `t()` the way a key label is.
 */
export const isLevelHeadingTranslated = (level: KeyLabelKey): boolean =>
  level.titleTranslated === true && isNonEmptyString(level.title)
