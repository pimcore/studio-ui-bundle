/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useCallback, useState } from 'react'
import { type RefSelectProps } from 'antd/es/select'
import { useEditMode } from '@Pimcore/components/grid/edit-mode/use-edit-mode'
import { Select } from '@Pimcore/components/select/select'
import { useStyles } from './select-cell.styles'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import { Spin } from '@Pimcore/components/spin/spin'
import { resolveOptions, type SelectOptionsHookContext, type SelectOptionType, stringifyOptionValue } from '../../utils/select-options'

export interface SelectCellConfig {
  options?: string[] | SelectOptionType[]
  useOptionsHook?: (
    fieldName: string,
    context?: SelectOptionsHookContext
  ) => { isLoading: boolean, options: SelectOptionType[] } | undefined
  fieldName?: string
  allowClear?: boolean
}

export const SelectCell = (props: DefaultCellProps): React.JSX.Element => {
  const { styles } = useStyles()
  const { column, getValue } = props
  const { isInEditMode, disableEditMode, fireOnUpdateCellDataEvent } = useEditMode(props)
  const [open, setOpen] = useState<boolean>(false)
  const config = column.columnDef.meta?.config as SelectCellConfig | undefined

  /**
   * Focus and open on attach rather than on the edit-mode transition: a column whose options are
   * fetched renders the spinner instead of the select while the request is in flight, so a cell put
   * into edit mode mid-request has no select to focus yet. The select is only rendered in edit mode,
   * so being attached is itself the condition. The callback identity is stable, so React calls it on
   * the select's mount and unmount and not on every render — an unstable one would re-focus and
   * re-open on each pass.
   */
  const attachSelect = useCallback((instance: RefSelectProps | null): void => {
    if (instance === null) {
      return
    }

    instance.focus()
    setOpen(true)
  }, [])

  if (config === undefined) {
    return getValue()
  }

  const optionsResult = resolveOptions(
    config,
    config.fieldName ?? String(props.column.columnDef.meta?.columnKey),
    // The first row's id is the same for every cell of the page, so one request serves the column.
    { objectId: props.row.original?.id, enabled: isInEditMode, pageObjectId: props.table?.getRowModel()?.rows[0]?.original?.id }
  )
  if (optionsResult.isLoading) {
    return (
      <div className={ [styles['select-cell'], 'default-cell__content'].join(' ') }>
        <Spin type="classic" />
      </div>
    )
  }
  const options = optionsResult.options

  const currentValue = stringifyOptionValue(getValue())
  const displayOption = options.find((option: SelectOptionType) => stringifyOptionValue(option.value) === currentValue)
  const displayValue = displayOption?.displayValue ?? displayOption?.label ?? getValue()

  if (!isInEditMode) {
    return (
      <div className={ [styles['select-cell'], 'default-cell__content', 'default-cell__content--padded'].join(' ') }>
        {displayValue}
      </div>
    )
  }

  return (
    <div className={ [styles['select-cell'], 'default-cell__content', 'default-cell__content--padded'].join(' ') }>
      <Select
        allowClear={ config.allowClear ?? false }
        onBlur={ disableEditMode }
        onChange={ onChange }
        open={ open }
        options={ options }
        popupMatchSelectWidth={ false }
        ref={ attachSelect }
        value={ currentValue }
      />
    </div>
  )

  function onChange (value: string | undefined): void {
    fireOnUpdateCellDataEvent(value ?? null)
    disableEditMode()
  }
}

export type { SelectOptionType }
