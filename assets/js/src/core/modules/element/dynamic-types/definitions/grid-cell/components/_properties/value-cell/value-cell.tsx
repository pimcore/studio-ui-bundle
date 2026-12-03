/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import React from 'react'
import { Alert } from 'antd'
import { useInjection } from '@Pimcore/app/depency-injection'
import { type DynamicTypeGridCellRegistry } from '../../../dynamic-type-grid-cell-registry'
import { addColumnConfig } from '@Pimcore/components/grid/columns/helpers'
import { isNumber, isString } from 'lodash'
import dayjs from 'dayjs'

const typeMapping = {
  text: 'input',
  bool: 'checkbox'
}

/** The date cell reads Unix timestamps; the API sends ISO text, an edited cell holds a timestamp. */
const toUnixTimestamp = (value: unknown): number | null => {
  if (isNumber(value)) {
    return value
  }

  const date = isString(value) && value !== '' ? dayjs(value) : null

  return date?.isValid() === true ? date.unix() : null
}

export const ValueCell = (props: DefaultCellProps): React.JSX.Element => {
  const propertyType = props.row.original.type as string
  const gridCellRegistry = useInjection<DynamicTypeGridCellRegistry>('DynamicTypes/GridCellRegistry')
  const type: string = typeMapping[propertyType] ?? propertyType

  function renderCell (): React.JSX.Element {
    if (!gridCellRegistry.hasDynamicType(type)) {
      return (
        <Alert
          message="cell type not supported"
          style={ { display: 'flex' } }
          type="warning"
        />
      )
    }

    const dynamicType = gridCellRegistry.getDynamicType(type)
    let enrichedProps = props
    if (type === 'select') {
      enrichedProps = addColumnConfig(props, {
        options: isString(props.row.original.config)
          ? props.row.original.config.split(',').map((value: string) => {
              return { value, label: value }
            }
            )
          : undefined
      })
    }
    if (type === 'date') {
      enrichedProps = {
        ...addColumnConfig(props, { showTime: true, nullWhenCleared: true }),
        getValue: <TValue, >() => toUnixTimestamp(props.getValue()) as TValue
      }
    }
    return dynamicType.getGridCellComponent(enrichedProps)
  }

  return (
    <>
      {renderCell()}
    </>
  )
}
