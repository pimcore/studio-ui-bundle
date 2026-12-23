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
import { type ClassificationStoreGroupScope, groupScopeOf } from './group-scope'

/** Separates the group half of a classification store label from the key half, at every site that shows both. */
export const GROUP_SEPARATOR = ' - '

/** What a scoped filter row is named after, instead of after the one group it was picked under. */
const GROUP_SCOPE_LABELS: Record<ClassificationStoreGroupScope, string> = {
  any: 'classification-store.filter.group-scope.any',
  all: 'classification-store.filter.group-scope.all'
}

/** What a classification store column's or filter row's configuration says about the group of the key it addresses. */
export interface ClassificationStoreGroupLabelConfig {
  /** The group's label resolved for the label language; null where nothing resolved. */
  groupTitle?: string | null
  /** Whether `groupTitle` came from a stored label row, the only rung already written in that language. */
  groupTitleTranslated?: boolean
  /** Which groups the key is read in; absent reads the one group `groupTitle` names. */
  groupScope?: ClassificationStoreGroupScope
}

// The backend may serialize an unresolved config as `false` or as an array, so the members are read off an object only.
const groupLabelConfigOf = (config: unknown): ClassificationStoreGroupLabelConfig =>
  isObject(config) ? config as ClassificationStoreGroupLabelConfig : {}

/**
 * A classification store key's label with the title of its group in front of it.
 *
 * The group half follows the rule the key half already follows: only a stored label row is written in the
 * requested language, so only that one is shown verbatim, and below it the title is the technical name,
 * which still wants `t()`. Where no non-empty group title resolved there is no prefix and no separator at
 * all, so the label reads exactly as it did before. Decided from the configuration alone, so one function
 * serves a grid column, a grid-config row, a batch-edit row and a filter row with no caller argument.
 */
export const groupPrefixedLabel = (config: unknown, keyLabel: string, t: (key: string) => string): string => {
  const { groupTitle, groupTitleTranslated } = groupLabelConfigOf(config)

  // A row that reads the key across its groups has no one group to name - the stored `groupTitle` is
  // the anchor the picker listed it under - and the two scopes ask different questions, so which one
  // it is belongs in the name rather than only in the selector.
  const scope = groupScopeOf(config)

  if (scope !== null) {
    return `${keyLabel} (${t(GROUP_SCOPE_LABELS[scope])})`
  }

  if (!isNonEmptyString(groupTitle)) {
    return keyLabel
  }

  return (groupTitleTranslated === true ? groupTitle : t(groupTitle)) + GROUP_SEPARATOR + keyLabel
}
