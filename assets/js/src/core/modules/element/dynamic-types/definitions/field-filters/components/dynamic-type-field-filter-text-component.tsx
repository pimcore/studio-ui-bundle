/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useState } from 'react'
import { Input } from 'antd'
import { type AbstractFieldFilterDefinition } from '../dynamic-type-field-filter-abstract'
import { useDynamicFilter } from '@Pimcore/components/dynamic-filter/provider/use-dynamic-filter'

export interface DynamicTypeFieldFilterTextProps extends AbstractFieldFilterDefinition {
  // Shows a stored list as one comma-separated string.
  joinList?: boolean
}

export const DynamicTypeFieldFilterTextComponent = ({ joinList = false }: DynamicTypeFieldFilterTextProps): React.JSX.Element => {
  const { data, setData, commit } = useDynamicFilter()
  const toText = (raw: unknown): any => joinList && Array.isArray(raw) ? raw.join(',') : raw
  const [_value, setValue] = useState(toText(data))

  useEffect(() => {
    setValue(toText(data))
  }, [data])

  return (
    <Input
      onBlur={ onBlur }
      onChange={ (event) => { setValue(event.target.value) } }
      onPressEnter={ onPressEnter }
      type='text'
      value={ _value }
    />
  )

  function onBlur (): void {
    setData(_value)
  }

  /**
   * Hosts that apply filters immediately expose commit(), so Enter applies the value
   * right away. Hosts that only collect a draft until their own "Apply" button have no
   * commit(), and Enter behaves like leaving the field.
   */
  function onPressEnter (): void {
    if (commit !== undefined) {
      commit(_value)
      return
    }

    setData(_value)
  }
}
