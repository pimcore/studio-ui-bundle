/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { variantColumnSuffix } from '@Pimcore/modules/data-object/classification-store/utils/variant-column'
import { useTranslation } from 'react-i18next'
import { type AbstractDecoratorProps } from '@Pimcore/modules/element/listing/decorators/abstract-decorator'
import { isEmptyValue } from '@Pimcore/utils/type-utils'
import { hasFieldDefinition } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/has-field-definition'
import { groupPrefixedLabel } from '@Pimcore/modules/data-object/classification-store/utils/group-prefixed-label'
import { classificationStoreKeyLabel } from './classification-store-key-label'

export const withAdvancedColumnConfig = (useBaseHook: AbstractDecoratorProps['useGridOptions']): AbstractDecoratorProps['useGridOptions'] => {
  const useAdvancedColumnConfigExtension: AbstractDecoratorProps['useGridOptions'] = () => {
    const { transformGridColumn: baseTransformGridColumn, ...baseMethods } = useBaseHook()
    const { t } = useTranslation()

    const transformGridColumn: typeof baseTransformGridColumn = (column) => {
      const baseColumn = baseTransformGridColumn(column)

      if (column.type !== 'dataobject.adapter' && column.type !== 'dataobject.objectbrick' && column.type !== 'dataobject.classificationstore') {
        return baseColumn
      }

      let translationKey = column.key!

      if (hasFieldDefinition(column.config)) {
        const fieldDefinition = column.config.fieldDefinition as Record<string, any>
        translationKey = !isEmptyValue(fieldDefinition?.title) ? fieldDefinition?.title : column.key
      }

      // a classification store key labelled by a label row is already in the requested language
      const keyLabel = classificationStoreKeyLabel(column)
      // the group the key belongs to goes in front of it; the variant and locale suffixes stay last
      const label = groupPrefixedLabel(column.config, keyLabel ?? t(translationKey), t)

      return {
        ...baseColumn,
        header: label + variantColumnSuffix(column) + (column.locale !== undefined && column.locale !== null ? ` (${column.locale})` : ''),
        meta: {
          ...baseColumn.meta,
          config: {
            ...baseColumn?.meta?.config ?? {},
            dataObjectType: column.config?.fieldDefinition?.fieldtype ?? column.frontendType,
            dataObjectConfig: {
              ...column.config
            }
          }
        }
      }
    }

    return {
      ...baseMethods,
      transformGridColumn
    }
  }

  return useAdvancedColumnConfigExtension
}
