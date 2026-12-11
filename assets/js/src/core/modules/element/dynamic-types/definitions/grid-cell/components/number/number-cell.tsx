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
import { getDecimalSeparator } from '@Pimcore/utils/number'
import { isNumber } from 'lodash'

export interface NumberCellProps extends DefaultCellProps {}

export const NumberCell = (props: NumberCellProps): React.JSX.Element => {
  const { isInEditMode, editModeInitialValue, disableEditMode, fireOnUpdateCellDataEvent } = useEditMode(props)
  // a string value is an uncommitted numeric prefix ('-' or the decimal separator) typed to start editing
  const [value, setValue] = useState<number | string | null>(props.getValue() as number)
  const element = useRef<InputNumberRef>(null)

  useEffect(() => {
    if (isInEditMode) {
      if (editModeInitialValue !== null) {
        // typing on the focused cell started editing — the typed character replaces the value
        if (/^[0-9]$/.test(editModeInitialValue)) {
          setValue(Number(editModeInitialValue))
        } else if (editModeInitialValue === '-' || editModeInitialValue === '.' || editModeInitialValue === getDecimalSeparator()) {
          // '.' is always accepted: the number input takes it as a numeric character in every locale
          setValue(editModeInitialValue)
        }
      }

      element.current?.focus()
    }
  }, [isInEditMode])

  function saveValue (): void {
    if (typeof value === 'string' && !Number.isFinite(Number(value))) {
      // only an uncommitted prefix like '-' was typed — nothing to save
      disableEditMode()
      return
    }

    fireOnUpdateCellDataEvent(typeof value === 'string' ? Number(value) : value)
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
          { isNumber(cellValue) ? cellValue : toDisplayString(cellValue) }
        </>
      )
    }

    return (
      <InputNumber
        className="w-full"
        decimalSeparator={ getDecimalSeparator() }
        defaultValue={ isNumber(cellValue) ? cellValue : undefined }
        onBlur={ onBlur }
        onChange={ (val) => { setValue(val) } }
        onKeyDown={ onKeyDown }
        ref={ element }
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
