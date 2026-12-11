/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useRef, useState } from 'react'
import { InputNumber } from 'antd'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import { useEditMode } from '@Pimcore/components/grid/edit-mode/use-edit-mode'
import type { InputNumberRef } from 'rc-input-number'
import { toDisplayString } from '@Pimcore/utils/type-utils'
import { formatNumber, getDecimalSeparator } from '@Pimcore/utils/number'
import { isNumber } from 'lodash'

// Field settings of a numeric object data type, carried through the column meta
// so the in-cell editor behaves like the field in the object editor.
export interface NumberCellConfig {
  min?: number
  max?: number
  precision?: number
  step?: number
}

export interface NumberCellProps extends DefaultCellProps {}

export const NumberCell = (props: NumberCellProps): React.JSX.Element => {
  const { isInEditMode, disableEditMode, fireOnUpdateCellDataEvent } = useEditMode(props)
  const [value, setValue] = useState<number | null>(props.getValue() as number)
  const element = useRef<InputNumberRef>(null)
  const config = props.column.columnDef.meta?.config as NumberCellConfig | undefined

  useEffect(() => {
    if (isInEditMode) {
      element.current?.focus()
    }
  }, [isInEditMode])

  // antd's InputNumber only applies precision/min/max when the input is left —
  // normalize manually so saving with Enter commits the same value as the object editor.
  function normalizeValue (val: number | null): number | null {
    if (!isNumber(val)) {
      return val
    }

    let normalized = val

    if (isNumber(config?.precision)) {
      normalized = Number(normalized.toFixed(config.precision))
    }

    if (isNumber(config?.min) && normalized < config.min) {
      normalized = config.min
    }

    if (isNumber(config?.max) && normalized > config.max) {
      normalized = config.max
    }

    return normalized
  }

  function saveValue (): void {
    fireOnUpdateCellDataEvent(normalizeValue(value))
    disableEditMode()
  }

  function onKeyDown (event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      saveValue()
    }
  }

  function onBlur (): void {
    saveValue()
  }

  function getCellContent (): React.JSX.Element {
    const cellValue = props.getValue()

    if (!isInEditMode) {
      return (
        <>
          { isNumber(cellValue) ? formatNumber({ value: cellValue }) : toDisplayString(cellValue) }
        </>
      )
    }

    return (
      <InputNumber
        className="w-full"
        decimalSeparator={ getDecimalSeparator() }
        defaultValue={ isNumber(cellValue) ? cellValue : undefined }
        max={ config?.max }
        min={ config?.min }
        onBlur={ onBlur }
        onChange={ (val) => { setValue(val) } }
        onKeyDown={ onKeyDown }
        precision={ config?.precision }
        ref={ element }
        step={ config?.step }
        value={ value }
      />
    )
  }

  return (
    <div className="default-cell__content default-cell__content--padded">
      { getCellContent() }
    </div>
  )
}
