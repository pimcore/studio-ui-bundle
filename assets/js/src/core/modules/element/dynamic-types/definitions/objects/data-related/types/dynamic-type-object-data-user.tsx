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
import type { FormItemProps } from 'antd/es/form/FormItem'
import {
  DynamicTypeObjectDataAbstractSelect,
  type SelectProps
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/types/abstract/dynamic-type-object-data-abstract-select'
import { type AbstractObjectDataDefinition, type GetGridCellDefinitionProps } from '../dynamic-type-object-data-abstract'
import { type SelectCellConfig } from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/components/select/select-cell'
import { usePageDynamicSelectOptions } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/hooks/use-dynamic-select-options'
import { DynamicSelectField } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/dynamic-select-field/dynamic-select-field'
import { type DynamicTypeFieldFilterAbstract } from '../../../field-filters/dynamic-type-field-filter-abstract'
import { container } from '@Pimcore/app/depency-injection'
import { serviceIds } from '@Pimcore/app/config/services/service-ids'

export class DynamicTypeObjectDataUser extends DynamicTypeObjectDataAbstractSelect {
  id: string = 'user'

  dynamicTypeFieldFilterType: DynamicTypeFieldFilterAbstract = container.get(serviceIds['DynamicTypes/FieldFilter/Multiselect'])

  // Dynamic options depend on the individual object, so they can't be batch-assigned.
  isAllowedInBatchEditForField (fieldDefinition?: Record<string, any>): boolean {
    return super.isAllowedInBatchEditForField(fieldDefinition) && fieldDefinition?.dynamicOptions !== true
  }

  protected getGridCellSelectConfig (props: GetGridCellDefinitionProps): SelectCellConfig {
    const config = super.getGridCellSelectConfig(props)

    // Without column options a read-only cell fetches the list once per page instead of showing raw ids.
    if (props.objectProps.dynamicOptions === true && (config.options ?? []).length === 0) {
      return { ...config, useOptionsHook: usePageDynamicSelectOptions }
    }

    return config
  }

  getObjectDataComponent (props: SelectProps): React.ReactElement<AbstractObjectDataDefinition> {
    if (props.dynamicOptions === true) {
      return (
        <DynamicSelectField
          { ...props }
          keepSeedOnEmptyList
        />
      )
    }

    return super.getObjectDataComponent(props)
  }

  getObjectDataFormItemProps (props: SelectProps): FormItemProps {
    return {
      ...super.getObjectDataFormItemProps(props),
      // The Form.Item injects the stored user id (a number), the option values are strings.
      getValueProps: (value: unknown) => ({ value: this.normalizeValue(value) })
    }
  }
}
