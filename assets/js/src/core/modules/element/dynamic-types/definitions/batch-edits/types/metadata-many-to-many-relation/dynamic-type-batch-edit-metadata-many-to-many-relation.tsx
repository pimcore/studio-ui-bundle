/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactElement } from 'react'
import { injectable } from 'inversify'
import { type AbstractBatchEditDefinition, type DynamicTypeBatchEditAbstract } from '@Pimcore/modules/element/dynamic-types/definitions/batch-edits/dynamic-type-batch-edit-abstract'
import { DynamicTypeBatchEditMetadataManyToManyRelationComponent } from '@Pimcore/modules/element/dynamic-types/definitions/batch-edits/components/metadata-many-to-many-relation/dynamic-type-batch-edit-metadata-many-to-many-relation-component'

@injectable()
export class DynamicTypeBatchEditMetadataManyToManyRelation implements DynamicTypeBatchEditAbstract {
  // The column type instead of the frontend type, which data object relation columns share.
  id = 'metadata.manyToManyRelation'

  getBatchEditComponent (props: AbstractBatchEditDefinition): ReactElement<AbstractBatchEditDefinition> {
    return (
      <DynamicTypeBatchEditMetadataManyToManyRelationComponent { ...props } />
    )
  }
}
