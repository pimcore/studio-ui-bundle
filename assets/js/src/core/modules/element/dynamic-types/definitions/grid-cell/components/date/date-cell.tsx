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
import { FormattedDate } from '@Pimcore/components/formatted-date/formatted-date'
import { useEditMode } from '@Pimcore/components/grid/edit-mode/use-edit-mode'
import type { PickerRef } from 'rc-picker'
import { DatePicker } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { FormattedDateTime } from '@Pimcore/components/formatted-date-time/formatted-date-time'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import { pickerValueToUnix } from '@Pimcore/utils/date-time'

export interface DateCellConfig {
  showTime: boolean
  /** report a cleared picker as null instead of the timestamp 0 */
  nullWhenCleared?: boolean
}

// Typed input has to match one of these; without them a date and time is only taken with seconds.
// The first one is shown in the input.
const DATE_TIME_INPUT_FORMATS = ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD HH:mm:ss']

export const DateCell = (props: DefaultCellProps): React.JSX.Element => {
  const { isInEditMode, disableEditMode, fireOnUpdateCellDataEvent } = useEditMode(props)
  const [open, setOpen] = useState<boolean>(false)
  const datePickerRef = useRef<PickerRef>(null)
  const { column } = props
  const config: DateCellConfig | undefined = column.columnDef.meta?.config as DateCellConfig | undefined
  const showTime = config?.showTime ?? false

  useEffect(() => {
    if (isInEditMode) {
      setOpen(true)
      datePickerRef.current?.focus()
    }
  }, [isInEditMode])

  function saveValue (value: number | null): void {
    fireOnUpdateCellDataEvent(value)
    disableEditMode()
  }

  const value = Number(props.getValue()) !== 0 ? dayjs.unix(Number(props.getValue())) : null

  function getCellContent (): React.JSX.Element {
    if (!isInEditMode) {
      if (value === null || isNaN(Number(props.getValue()))) {
        return <></>
      }
      return (
        showTime ? <FormattedDateTime timestamp={ value.unix() } /> : <FormattedDate timestamp={ value.unix() } />
      )
    }

    function onKeyDown (e: React.KeyboardEvent<HTMLInputElement>): void {
      if (e.key === 'Escape' || e.key === 'Enter') {
        disableEditMode()
      }
    }

    return (
      <DatePicker
        format={ showTime ? DATE_TIME_INPUT_FORMATS : undefined }
        needConfirm
        onChange={ (date: Dayjs | null) => {
          saveValue(date === null && config?.nullWhenCleared === true ? null : pickerValueToUnix(date))
        } }
        onKeyDown={ onKeyDown }
        onOk={ disableEditMode }
        open={ open }
        ref={ datePickerRef }
        showTime={ showTime ? { format: 'HH:mm' } : false }
        value={ value }
      />
    )
  }

  return (
    <div className="default-cell__content default-cell__content--padded">
      {getCellContent()}
    </div>
  )
}
