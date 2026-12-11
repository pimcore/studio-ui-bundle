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

/** Listing values of numeric fields can arrive as strings (e.g. from a classification store). */
const toFiniteNumber = (value: unknown): number | null => {
  if (isNumber(value) && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value)
  }

  return null
}

export const NumberCell = (props: NumberCellProps): React.JSX.Element => {
  const { isInEditMode, disableEditMode, fireOnUpdateCellDataEvent } = useEditMode(props)
  const [value, setValue] = useState<number | null>(toFiniteNumber(props.getValue()))
  const element = useRef<InputNumberRef>(null)
  const config = props.column.columnDef.meta?.config as NumberCellConfig | undefined

  useEffect(() => {
    if (isInEditMode) {
      // the cell value can have changed since the last edit session (refresh, another
      // update) — start every session from the current value, never from a stale draft
      setValue(toFiniteNumber(props.getValue()))
      element.current?.focus()
    }
  }, [isInEditMode])

  // antd's InputNumber only applies precision/min/max when the input is left —
  // normalize manually so saving with Enter commits the same value as the object editor.
  function normalizeValue (val: number | null): number | null {
    let normalized = toFiniteNumber(val)

    if (normalized === null) {
      return val
    }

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

  // antd's InputNumber withholds onChange for out-of-range typed text until the input is left,
  // so the draft state can lag behind what the user sees — read the input text itself on save.
  function readInputValue (): number | null {
    const inputElement = element.current?.nativeElement?.querySelector('input')

    if (inputElement == null) {
      return value
    }

    const text = inputElement.value.trim()

    if (text === '') {
      return null
    }

    const parsed = Number(text.replace(getDecimalSeparator(), '.'))

    return Number.isFinite(parsed) ? parsed : value
  }

  function saveValue (): void {
    fireOnUpdateCellDataEvent(normalizeValue(readInputValue()))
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
    const numericCellValue = toFiniteNumber(cellValue)

    if (!isInEditMode) {
      return (
        <>
          { numericCellValue !== null ? formatNumber({ value: numericCellValue }) : toDisplayString(cellValue) }
        </>
      )
    }

    return (
      <InputNumber
        className="w-full"
        decimalSeparator={ getDecimalSeparator() }
        defaultValue={ numericCellValue ?? undefined }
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
