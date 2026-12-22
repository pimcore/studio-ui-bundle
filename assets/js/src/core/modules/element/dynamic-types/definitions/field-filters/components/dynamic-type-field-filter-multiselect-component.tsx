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
import { Select } from '@Pimcore/components/select/select'
import { useDynamicFilter } from '@Pimcore/components/dynamic-filter/provider/use-dynamic-filter'
import { type DefaultOptionType } from 'antd/es/select'
import { isNil } from 'lodash'
import { renderSelectOptionLabel, stringifyOptionValue } from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/utils/select-options'
import { DynamicTypeFieldFilterTextComponent } from './dynamic-type-field-filter-text-component'
import { useTranslation } from 'react-i18next'

export type MultiselectValue = string[]

// A user column's control can change between a select and free text, so a saved string value is split.
const toMultiselectValue = (data: unknown): MultiselectValue => {
  if (Array.isArray(data)) {
    // transformFilterToApiRequest stringifies the ids it sends, so a saved list comes back as
    // strings against options whose value is the numeric user id. Both sides are read as strings
    // here (as the editor and the grid cell already do) or mode="multiple" matches neither.
    return data.map(String)
  }

  if (isNil(data) || data === '') {
    return []
  }

  return String(data).split(',')
}

export const DynamicTypeFieldFilterMultiselectComponent = (): React.JSX.Element => {
  const { setData, data, config } = useDynamicFilter()
  const { t } = useTranslation()
  // Only a user column's value is normalized: its ids are the one list the request transform
  // stringifies against numeric options. Every other select/multiselect column keeps its stored
  // representation, so no shipped column and no saved filter of one changes.
  const isUserColumn = config?.fieldDefinition?.fieldtype === 'user'
  const isDynamicUser = isUserColumn && config?.fieldDefinition?.dynamicOptions === true
  const readValue = (raw: unknown): MultiselectValue => isUserColumn ? toMultiselectValue(raw) : raw as MultiselectValue
  const [value, setValue] = useState<string[]>(readValue(data))

  useEffect(() => {
    setValue(readValue(data))
  }, [data])

  const options = config?.fieldDefinition?.options ?? config?.definition?.options
  // Column options only, as the request transform does, so a list offered here is never rewritten to free text.
  const userListOptions = config?.fieldDefinition?.options
  const offersUserList = config?.fieldDefinition?.fieldtype === 'user' &&
    Array.isArray(userListOptions) && userListOptions.length > 0

  // Dynamic options usually differ per object, so use a free-text filter; a user list is the same for every object.
  if (config?.fieldDefinition?.dynamicOptions === true && !offersUserList) {
    return <DynamicTypeFieldFilterTextComponent joinList={ isDynamicUser } />
  }

  let formattedOptions: DefaultOptionType[] = []

  if (Array.isArray(options)) {
    formattedOptions = options.map((opt) => ({
      ...renderSelectOptionLabel(String(opt?.key)),
      // The counterpart of the value normalization above, for the same reason.
      value: isUserColumn ? stringifyOptionValue(opt?.value) : opt?.value
    }))
  }

  // HTML labels are searched by their title, plain labels by the label itself
  const hasHtmlLabels = formattedOptions.some(o => o.title !== undefined)

  // An empty select value is matched as "no value" (null or '') by the backend.
  const offersEmptyOption = config?.fieldDefinition?.fieldtype === 'select' &&
    !formattedOptions.some(o => o.value === '')

  if (offersEmptyOption) {
    const emptyLabel = t('empty')
    formattedOptions = [
      { label: emptyLabel, value: '', ...(hasHtmlLabels ? { title: emptyLabel } : {}) },
      ...formattedOptions
    ]
  }

  const handleChange = (value: MultiselectValue): void => {
    setValue(value)
    setData(value)
  }

  return (
    <Select
      mode="multiple"
      onChange={ handleChange }
      optionFilterProp={ hasHtmlLabels ? 'title' : 'label' }
      options={ formattedOptions }
      showSearch={ config?.showSearch ?? false }
      style={ { width: '100%' } }
      value={ value }
    />
  )
}
