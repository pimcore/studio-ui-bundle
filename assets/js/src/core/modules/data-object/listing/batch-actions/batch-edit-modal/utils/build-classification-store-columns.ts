/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type BatchEdit } from '../batch-edit-provider'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { type ClassificationStoreKeySelection } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { variantNameOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-name'
import { variantOfColumn, variantSlotsOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-column'
import { declaredVariantsOf } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/multi-value/multi-value-slots'
import { defaultVariantDeclarationOf } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/utils/multi-value-members'

const isInBatchEdits = (batchEdits: BatchEdit[], baseColumn: AvailableColumn, item: ClassificationStoreKeySelection, variantName: string | null): boolean => {
  return batchEdits.some((batchEdit) => {
    // the ids a classification store row is configured with are the layout's own, i.e. numbers
    const config = batchEdit.config as { keyId?: number, groupId?: number } | undefined
    return batchEdit.key === baseColumn.key && config?.keyId === item.id && config?.groupId === item.groupId && variantOfColumn(batchEdit) === variantName
  })
}

export const buildClassificationStoreColumns = (baseColumn: AvailableColumn, items: ClassificationStoreKeySelection[], batchEdits: BatchEdit[]): AvailableColumn[] => {
  const columnsToAdd: AvailableColumn[] = []

  for (const item of items) {
    // the schema publishes a key's layout definition as free-form JSON; only its field type is read here
    const itemDefinition = item.definition as Record<string, any>
    const variants = item.variants

    for (const variant of variantSlotsOf(variants, defaultVariantDeclarationOf(item))) {
      const variantName = variant === null ? null : variantNameOf(variant)

      if (isInBatchEdits(batchEdits, baseColumn, item, variantName)) {
        continue
      }

      columnsToAdd.push({
        ...baseColumn,
        key: `${baseColumn.key}`,
        frontendType: itemDefinition?.fieldtype,
        config: {
          keyId: item.id,
          groupId: item.groupId,
          variant: variantName,
          // the row's tag is built from this configuration, so the group half of its label travels with it
          groupTitle: item.groupTitle ?? null,
          groupTitleTranslated: item.groupTitleTranslated === true,
          fieldDefinition: variant === null ? itemDefinition : { ...itemDefinition, variants: declaredVariantsOf(variants) }
        }
      })
    }
  }

  return columnsToAdd
}
