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
import { DynamicTypeFieldFilterAbstract } from '../../dynamic-type-field-filter-abstract'
import {
  DynamicTypeFieldFilterObjectAdapterComponent,
  type DynamicTypeFieldFilterObjectAdapterProps
} from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/components/dynamic-type-field-filter-object-adapter'
import { MultiValueFilterSupportProvider } from '../../utils/multi-value-filter-support'
import { type FieldFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/context-layer/provider/field-filters/field-filters-provider'
import { keyFilterTypeOf } from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/utils/key-filter-type'
import { container, serviceIds } from '@sdk/app'
import { type DynamicTypeObjectDataRegistry } from '@sdk/modules/element'
import { isNonEmptyString } from '@Pimcore/utils/type-utils'
import { groupScopeOf } from '@Pimcore/modules/data-object/classification-store/utils/group-scope'

@injectable()
export class DynamicTypeFieldFilterClassificationStore extends DynamicTypeFieldFilterAbstract {
  id = 'dataobject.classificationstore'

  shouldOverrideFilterType (): boolean {
    return true
  }

  // Its fields are addressed by group and key, which a "no value" search does not cover
  isEmptyFilterAvailable (): boolean {
    return false
  }

  getFieldFilterComponent (props: DynamicTypeFieldFilterObjectAdapterProps): ReactElement<DynamicTypeFieldFilterObjectAdapterProps> {
    // The classification store filter only takes a single string, whatever the host supports.
    return (
      <MultiValueFilterSupportProvider supported={ false }>
        <DynamicTypeFieldFilterObjectAdapterComponent { ...props } />
      </MultiValueFilterSupportProvider>
    )
  }

  shouldApply (filter: FieldFilter): boolean {
    const objectRegistry = container.get<DynamicTypeObjectDataRegistry>(serviceIds['DynamicTypes/ObjectDataRegistry'])
    const typeId = keyFilterTypeOf(filter.meta.fieldDefinition)

    // A delegate the registry no longer holds drops this one filter instead of failing the listing.
    if (!objectRegistry.hasDynamicType(typeId)) {
      return false
    }

    const objectType = objectRegistry.getDynamicType(typeId)

    return objectType.dynamicTypeFieldFilterType.shouldApply(filter)
  }

  transformFilterToApiRequest (filter: FieldFilter): any {
    const objectRegistry = container.get<DynamicTypeObjectDataRegistry>(serviceIds['DynamicTypes/ObjectDataRegistry'])

    const typeId = keyFilterTypeOf(filter.meta.fieldDefinition)

    if (!objectRegistry.hasDynamicType(typeId)) {
      return null
    }

    const objectType = objectRegistry.getDynamicType(typeId)
    const subTypeFilter = objectType.dynamicTypeFieldFilterType.transformFilterToApiRequest(filter)
    const filterType = objectType.dynamicTypeFieldFilterType.getFieldFilterType()

    const splittedType = filterType.split('.')
    splittedType[0] = 'classificationstore'

    const variant = filter.meta.variant
    const scope = groupScopeOf(filter.meta)

    return {
      ...filter,
      type: splittedType.join('.'),
      filterValue: {
        value: subTypeFilter.filterValue,
        keyId: filter.meta.keyId,
        // for a scoped filter this is the anchor group, and `groupScope` is what tells the backend
        // to read the key across the groups it is assigned to rather than in that one: `any` matches
        // on one group, `all` on every group that holds a value. Absent is that group alone.
        groupId: filter.meta.groupId,
        ...(scope !== null ? { groupScope: scope } : {}),
        // the default slot carries no variant, and the backend refuses an empty one
        ...(isNonEmptyString(variant) ? { variant } : {})
      }
    }
  }
}
