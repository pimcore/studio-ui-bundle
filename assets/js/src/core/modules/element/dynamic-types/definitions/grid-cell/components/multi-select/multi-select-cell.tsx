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
import cn from 'classnames'
import { useEditMode } from '@Pimcore/components/grid/edit-mode/use-edit-mode'
import { Select } from '@Pimcore/components/select/select'
import { Tag } from '@Pimcore/components/tag/tag'
import { useStyles } from './multi-select-cell.styles'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import { Spin } from '@Pimcore/components/spin/spin'
import { resolveOptions, type SelectOptionsHookContext, type SelectOptionType, stringifyOptionValue } from '../../utils/select-options'
import { isNil } from 'lodash'
import { META_SUPPORTS_BATCH_APPEND_MODE } from '@Pimcore/modules/data-object/listing/batch-actions/batch-append-mode/batch-append-mode'

export interface MultiSelectCellConfig {
  options?: string[] | SelectOptionType[]
  useOptionsHook?: (
    fieldName: string,
    context?: SelectOptionsHookContext
  ) => { isLoading: boolean, options: SelectOptionType[] } | undefined
  fieldName?: string
  maxItems?: number
  [META_SUPPORTS_BATCH_APPEND_MODE]?: boolean
}

export const MultiSelectCell = (props: DefaultCellProps): React.JSX.Element => {
  const { styles } = useStyles()
  const { column, getValue } = props
  const { isInEditMode, disableEditMode, fireOnUpdateCellDataEvent } = useEditMode(props)
  const [open, setOpen] = useState<boolean>(false)
  const config = column.columnDef.meta?.config as MultiSelectCellConfig | undefined

  /**
   * Focus and open on attach rather than on the edit-mode transition: entering edit mode is what
   * starts the options request for a dynamic column, and the spinner below stands in for the select
   * until it is answered, so there is no select to focus at the moment the transition happens. The
   * select is only rendered in edit mode, so being attached is itself the condition.
   */
  const attachSelect = useCallback((instance: RefSelectProps | null): void => {
    if (instance === null) {
      return
    }

    instance.focus()
    setOpen(true)
  }, [])

  const fieldName = config?.fieldName ?? String(props.column.columnDef.meta?.columnKey)
  const optionsResult = !isNil(config)
    ? resolveOptions(config, fieldName, { objectId: props.row.original?.id, enabled: isInEditMode })
    : { isLoading: false, options: [] }
  if (optionsResult.isLoading) {
    return (
      <div className={ [styles['multi-select-cell'], 'default-cell__content'].join(' ') }>
        <Spin type="classic" />
      </div>
    )
  }
  const options = optionsResult.options

  const rawValue: unknown[] = Array.isArray(getValue()) ? getValue() : []
  // Coerce stored values to string so numeric provider values match the (string-coerced) options.
  const value: string[] = rawValue.map((item) => stringifyOptionValue(item) ?? '')

  if (config === undefined) {
    return <>{value.join(', ')}</>
  }

  const displayOptions = value.map((_value: string) => {
    const option = options.find((option: SelectOptionType) => stringifyOptionValue(option.value) === _value)
    return { key: _value, display: option?.displayValue ?? option?.label ?? _value }
  })

  if (!isInEditMode) {
    return (
      <div className={ cn('default-cell__content', 'default-cell__content--padded', styles['multi-select-cell'], styles['multi-select-cell--read']) }>
        {displayOptions.map(({ key, display }) => (
          typeof display === 'string'
            ? <Tag key={ key }>{display}</Tag>
            : <React.Fragment key={ key }>{display}</React.Fragment>
        ))}
      </div>
    )
  }

  return (
    <div className={ cn('default-cell__content', 'default-cell__content--padded', styles['multi-select-cell']) }>
      <Select
        maxCount={ config.maxItems }
        mode="multiple"
        onBlur={ disableEditMode }
        onChange={ onChange }
        open={ open }
        options={ options }
        popupMatchSelectWidth={ false }
        ref={ attachSelect }
        value={ value }
      />
    </div>
  )

  function onChange (value: string): void {
    const meta = config?.[META_SUPPORTS_BATCH_APPEND_MODE] === true
      ? {
          [META_SUPPORTS_BATCH_APPEND_MODE]: true
        }
      : undefined
    fireOnUpdateCellDataEvent(value, meta)
  }
}
