/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { isObject } from 'lodash'
import { type AbstractBatchEditDefinition } from '@Pimcore/modules/element/dynamic-types/definitions/batch-edits/dynamic-type-batch-edit-abstract'
import { ManyToManyRelation } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/many-to-many-relation/many-to-many-relation'
import { convertAllowedTypes, type IRelationAllowedTypesClassDefinition } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/relations/allowed-types'
import { BatchEditFormItem } from '../../helpers/data-object/batch-edit-form-item'

interface MetadataRelationDefinition extends IRelationAllowedTypesClassDefinition {
  assetUploadPath?: string | null
  maxItems?: number | null
}

const hasDefinition = (config: unknown): config is { definition: MetadataRelationDefinition } => {
  return isObject(config) && 'definition' in config && isObject(config.definition)
}

export const DynamicTypeBatchEditMetadataManyToManyRelationComponent = ({ batchEdit }: AbstractBatchEditDefinition): React.JSX.Element => {
  const { key, config } = batchEdit

  if (!hasDefinition(config)) {
    throw new Error('Field definition is missing in config')
  }

  const { definition } = config

  return (
    <BatchEditFormItem
      component={
        <ManyToManyRelation
          { ...convertAllowedTypes(definition) }
          allowToClearRelation
          assetUploadPath={ definition.assetUploadPath }
          height={ null }
          maxItems={ definition.maxItems ?? null }
          pathFormatterClass={ null }
          width={ null }
        />
      }
      name={ [key] }
      supportsBatchAppendModes
    />
  )
}
