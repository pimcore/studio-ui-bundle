/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ClassificationStoreKeySelection } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import {
  defaultVariantDeclarationOf,
  multiValueMembersOf
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/utils/multi-value-members'
import { variantNameOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-name'
import { variantSlotsOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-column'
import { classificationStoreFilterLabel } from '@Pimcore/modules/data-object/classification-store/utils/classification-store-filter-label'
import { type ClassificationStoreGroupScope, groupScopeOf } from '@Pimcore/modules/data-object/classification-store/utils/group-scope'
import { newFilterRowId } from '@Pimcore/modules/data-object/classification-store/utils/filter-row-id'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { type IDynamicFilter } from '@Pimcore/components/dynamic-filter/provider/dynamic-filter-provider'

/**
 * What tells two classification store filter rows apart: the column, the key in its group, its variant, and
 * which groups it is read in. A scoped row stores the anchor group the picker listed the key under, so
 * without the scope the three states - this group only, any group, every group - would be one row, and
 * they ask three different questions of the backend.
 */
export const filterSlotId = (filter: Pick<IDynamicFilter, 'id' | 'config'>): string =>
  filter.id + JSON.stringify({
    keyId: filter.config?.keyId,
    groupId: filter.config?.groupId,
    variant: filter.config?.variant ?? null,
    groupScope: groupScopeOf(filter.config)
  })

/**
 * The filter rows one picked key adds to the panel: one per slot the key writes values in. The index holds a
 * declared variant under its own `<key>_<variant>` entry, so a filter that names no variant reads the default
 * slot and never matches a variant's value.
 *
 * `groupScope` is what the Keys across groups tab picked: the row then reads the key in several of its
 * groups, and `groupId` is the anchor the listing named rather than the group being searched. The row's own
 * selector can change it afterwards, so this is a starting value and not a property of the slot.
 */
export const classificationStoreFilterSlots = (
  column: AvailableColumn,
  item: ClassificationStoreKeySelection,
  t: (key: string) => string,
  groupScope?: ClassificationStoreGroupScope
): IDynamicFilter[] => {
  // the layout members where published, so a key declaring variants expands even when `definition` omits them
  const members = multiValueMembersOf(item)
  // the schema publishes a key's layout definition as free-form JSON; only its title and field type are read here
  const fieldDefinition = { ...item.definition as Record<string, any>, ...members }
  const nameTooltip = Array.isArray(column.group) ? column.group.join('/') : undefined
  const declaration = defaultVariantDeclarationOf(item)
  // the index keeps the value under the language the KEY is localized in; a key stating no flag of
  // its own takes the column field's, which is the rule the search index itself resolves by
  const localized = item.localized ?? column.localizable

  return variantSlotsOf(item.variants, declaration).map((variant) => {
    const config = {
      // The row's own identity, which outlives every setting of the row; see `newFilterRowId`.
      rowId: newFilterRowId(),
      fieldDefinition,
      groupId: item.groupId,
      keyId: item.id,
      // `variant: null` addresses the default slot, which is the only slot a key without variants has
      variant: variant === null ? null : variantNameOf(variant),
      // the row's name is stored, so the group half of its label travels with it and a reloaded filter reads identically
      groupTitle: item.groupTitle ?? null,
      groupTitleTranslated: item.groupTitleTranslated === true,
      // Only set where it holds, so a per-group row is stored exactly as it always was. It reaches
      // `filterValue` as the scope the backend reads, through the row's `meta`.
      ...(groupScope !== undefined ? { groupScope } : {}),
      translationKey: fieldDefinition.title
    }
    const translationKey = classificationStoreFilterLabel(config, t)

    return {
      data: undefined,
      id: column.key,
      translationKey,
      type: column.type,
      frontendType: fieldDefinition.fieldtype,
      localizable: localized,
      locale: localized ? column.locale : undefined,
      config: { ...config, translationKey },
      nameTooltip
    }
  })
}
