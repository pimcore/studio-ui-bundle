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
import { DynamicTypeFieldFilterMultiselectComponent } from '../../components/dynamic-type-field-filter-multiselect-component'
import { FieldFilterFrontendType } from '../../frontendTypes'
import { type FieldFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/context-layer/provider/field-filters/field-filters-provider'

@injectable()
export class DynamicTypeFieldFilterMultiselect extends DynamicTypeFieldFilterAbstract {
  id = 'multiselect'

  getFieldFilterType (): string {
    return FieldFilterFrontendType.Select
  }

  transformFilterToApiRequest (filter: FieldFilter): FieldFilter {
    const fieldDefinition = filter.meta?.fieldDefinition
    const offersUserList = fieldDefinition?.fieldtype === 'user' && Array.isArray(fieldDefinition?.options) && fieldDefinition.options.length > 0

    // Dynamic options usually differ per object, so filter by free text (string filter); a user list is the same for every object.
    if (fieldDefinition?.dynamicOptions === true && !offersUserList) {
      return {
        ...filter,
        key: filter.meta?.filters?.key ?? filter.key,
        type: FieldFilterFrontendType.String,
        // A user column's list becomes the comma-separated text the free-text control shows.
        ...(fieldDefinition?.fieldtype === 'user' && Array.isArray(filter.filterValue) ? { filterValue: filter.filterValue.join(',') } : {})
      }
    }

    const transformedFilter = { ...filter }
    if (Array.isArray(filter.filterValue)) {
      transformedFilter.filterValue = filter.filterValue.map(String)
    }

    return super.transformFilterToApiRequest(transformedFilter)
  }

  getFieldFilterComponent (): ReactElement<DynamicTypeFieldFilterAbstract> {
    return (
      <DynamicTypeFieldFilterMultiselectComponent />
    )
  }
}
