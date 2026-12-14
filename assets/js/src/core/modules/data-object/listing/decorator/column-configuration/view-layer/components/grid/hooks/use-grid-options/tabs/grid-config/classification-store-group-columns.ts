/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ClassificationStoreVariantLayout } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice.gen'
import {
  type ClassificationStoreCollection2,
  type ClassificationStoreGroupLayout2,
  type ClassificationStoreKeySelection
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { declaredVariantsOf } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/multi-value/multi-value-slots'
import {
  defaultVariantDeclarationOf,
  multiValueMembersOf
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/utils/multi-value-members'
import { variantNameOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-name'
import { variantSlotsOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-column'
import { type ClassificationStoreGroupLabelConfig } from '@Pimcore/modules/data-object/classification-store/utils/group-prefixed-label'
import { TabId } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/types'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'

/**
 * A key picked on the Group by Key tab: the layout of the key, plus the group it was picked in. Declared
 * with the response it is made of, so the `groupTitle` read below is the field the endpoint answers with
 * rather than an extra property on a narrower type.
 */
export type { ClassificationStoreKeySelection }

/** What the Group tab reports back: the layout of every group that was picked. */
export interface ClassificationStoreGroupUpdate {
  type: TabId.Group
  data: ClassificationStoreGroupLayout2[]
}

/** What the Group by Key tab reports back: every key that was picked. */
export interface ClassificationStoreGroupByKeyUpdate {
  type: TabId.GroupByKey
  data: ClassificationStoreKeySelection[]
}

/** What the classification store modal reports back when a selection is applied. */
export type ClassificationStoreColumnUpdate = ClassificationStoreGroupUpdate | ClassificationStoreGroupByKeyUpdate

/** The group, the key and the variant a classification store column is configured for. */
interface ClassificationStoreColumnConfig {
  groupId?: number
  keyId?: number
  variant?: string | null
}

/** Of a key's layout definition, only the field type decides how its column renders. */
interface ClassificationStoreKeyDefinition {
  fieldtype?: string
}

/** The grid column a key of a group is shown as; a variant of a `multiValue` key is a column of its own. */
const toColumn = (
  baseColumn: AvailableColumn,
  groupId: number,
  group: ClassificationStoreGroupLabelConfig,
  key: ClassificationStoreCollection2,
  variant: ClassificationStoreVariantLayout | null
): AvailableColumn => {
  // The layout publishes `multiValue` on the key itself; merge it so a response that omits it from `definition` still marks a repeating key.
  const definition = { ...key.definition, ...multiValueMembersOf(key) }
  const config = {
    keyId: key.id,
    groupId,
    // `variant: null` addresses the default slot; a column without the member would be expanded by the backend.
    variant: variant === null ? null : variantNameOf(variant),
    // The header is built from this configuration, and no payload it is built from names the key - so the label travels with the column.
    keyTitle: key.title ?? null,
    // Only a stored label row is already written in the label language; the header translates every other title.
    keyTitleTranslated: key.titleTranslated === true,
    // The group half of the label travels with the column for the same reason, and by the same rule.
    groupTitle: group.groupTitle ?? null,
    groupTitleTranslated: group.groupTitleTranslated === true,
    fieldDefinition: variant === null ? definition : { ...definition, variants: declaredVariantsOf(key.variants) }
  }

  return {
    ...baseColumn,
    frontendType: (key.definition as ClassificationStoreKeyDefinition).fieldtype,
    locale: baseColumn.localizable ? 'default' : undefined,
    config
  }
}

/** Whether the draft already holds a column of this field for that key of that group, in that variant. */
const hasColumnForKey = (columns: AvailableColumn[], baseColumn: AvailableColumn, groupId: number, keyId: number, variant: string | null): boolean =>
  columns.some((column) => {
    const config = column.config as ClassificationStoreColumnConfig

    return column.key === baseColumn.key && config.groupId === groupId && config.keyId === keyId && (config.variant ?? null) === variant
  })

/** The columns one key is shown as: one per declared variant in declaration order, then the default slot where the key permits it. */
const columnsOfKey = (
  baseColumn: AvailableColumn,
  groupId: number,
  group: ClassificationStoreGroupLabelConfig,
  key: ClassificationStoreCollection2,
  columns: AvailableColumn[]
): AvailableColumn[] => {
  return variantSlotsOf(key.variants, defaultVariantDeclarationOf(key))
    .filter((variant) => !hasColumnForKey(columns, baseColumn, groupId, key.id, variant === null ? null : variantNameOf(variant)))
    .map((variant) => toColumn(baseColumn, groupId, group, key, variant))
}

/** Columns a selection adds to the draft: one per slot of each key picked on Group by Key or of each picked group, in layout order and without the slots the draft already shows. */
export const classificationStoreColumnsToAdd = (
  update: ClassificationStoreColumnUpdate,
  baseColumn: AvailableColumn,
  columns: AvailableColumn[]
): AvailableColumn[] => {
  if (update.type === TabId.GroupByKey) {
    // the key payload names its group; the group layout the other tab receives names it as `title`
    return update.data.flatMap((key) => columnsOfKey(baseColumn, key.groupId, key, key, columns))
  }

  return update.data.flatMap((group) => group.keys.flatMap((key) => columnsOfKey(
    baseColumn,
    group.id,
    { groupTitle: group.title, groupTitleTranslated: group.titleTranslated },
    key,
    columns
  )))
}
