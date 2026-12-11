/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import {
  DynamicTypeObjectDataAbstractNumeric,
  type AbstractNumericObjectDataDefinition
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/types/abstract/dynamic-type-object-data-abstract-numeric'
import { type EditMode, type GetGridCellDefinitionProps, type GridCellColumnMeta } from '../dynamic-type-object-data-abstract'
import { type NumberCellConfig } from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/components/number/number-cell'
import { type DynamicTypeFieldFilterAbstract } from '@sdk/modules/element'
import { container } from '@Pimcore/app/depency-injection'
import { serviceIds } from '@Pimcore/app/config/services/service-ids'

export class DynamicTypeObjectDataNumeric extends DynamicTypeObjectDataAbstractNumeric {
  id: string = 'numeric'
  gridCellEditMode: EditMode = 'column-meta'
  dynamicTypeFieldFilterType: DynamicTypeFieldFilterAbstract = container.get(serviceIds['DynamicTypes/FieldFilter/Number'])

  /** A value that is not empty and does not parse as a finite number cannot be shown in the number input. */
  canReadValue (value: unknown): boolean {
    if (value === null || value === undefined || value === '') {
      return true
    }

    return (typeof value === 'number' || typeof value === 'string') && Number.isFinite(Number(value))
  }

  getGridCellColumnMeta (props: GetGridCellDefinitionProps): GridCellColumnMeta {
    const objectProps = props.objectProps as AbstractNumericObjectDataDefinition
    // Reuse the object editor's derivation of the input constraints (unsigned, integer, …)
    const { max, min, precision, step } = this.getObjectDataComponentProps(objectProps)
    const config: NumberCellConfig = {
      max: typeof max === 'number' ? max : undefined,
      min: typeof min === 'number' ? min : undefined,
      precision,
      step: typeof step === 'number' ? step : undefined
    }

    return {
      type: 'number',
      editable: objectProps.noteditable !== true,
      config
    }
  }
}
