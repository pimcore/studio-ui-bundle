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
import { type ClassificationStoreCollection2 } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice.gen'
import { variantNameOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-name'
import { variantOfColumn, variantSlotsOf } from '@Pimcore/modules/data-object/classification-store/utils/variant-column'
import { declaredVariantsOf } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/multi-value/multi-value-slots'
import { defaultVariantDeclarationOf } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/utils/multi-value-members'

const isInBatchEdits = (batchEdits: BatchEdit[], baseColumn: AvailableColumn, item, variantName: string | null): boolean => {
  return batchEdits.some((batchEdit) => {
    const config = batchEdit.config as { keyId: string, groupId: string } | undefined
    return batchEdit.key === baseColumn.key && config?.keyId === item.id && config?.groupId === item.groupId && variantOfColumn(batchEdit) === variantName
  })
}

export const buildClassificationStoreColumns = (baseColumn: AvailableColumn, items, batchEdits: BatchEdit[]): AvailableColumn[] => {
  const columnsToAdd: AvailableColumn[] = []

  for (const item of items) {
    const itemDefinition = item.definition
    const variants = item.variants as ClassificationStoreCollection2['variants']

    for (const variant of variantSlotsOf(variants, defaultVariantDeclarationOf(item as ClassificationStoreCollection2))) {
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
