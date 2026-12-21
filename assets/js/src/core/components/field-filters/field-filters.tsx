/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useMemo, useState } from 'react'
import { type IDynamicFilter } from '../dynamic-filter/provider/dynamic-filter-provider'
import { StackList, type StackListProps } from '../stack-list/stack-list'
import { DynamicFilter } from '../dynamic-filter/dynamic-filter'
import { IconButton } from '../icon-button/icon-button'
import { Tag } from '../tag/tag'
import { Flex } from '../flex/flex'
import { Tooltip } from '../tooltip/tooltip'
import { PermissionBasedLanguageSelectionControl } from '@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control'
import { useTranslation } from 'react-i18next'
import { Select } from '../select/select'
import { type FilterOperator } from '../dynamic-filter/filter-operator'
import { useEmptyFilterSupport } from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/utils/empty-filter-support'
import { useDynamicTypeResolver } from '@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver'
import { toFieldFilterType } from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/utils/to-field-filter-type'
import { GROUP_SCOPES, groupScopeOf } from '@Pimcore/modules/data-object/classification-store/utils/group-scope'
import { filterRowIdOf } from '@Pimcore/modules/data-object/classification-store/utils/filter-row-id'
import { classificationStoreFilterLabel } from '@Pimcore/modules/data-object/classification-store/utils/classification-store-filter-label'

export interface FieldFiltersProps {
  data: IDynamicFilter[]
  onChange?: (data: IDynamicFilter[]) => void
  onCommit?: (data: IDynamicFilter[]) => void
}

const VALUE_MODE = 'value'

export const FieldFilters = ({ data, onChange, onCommit }: FieldFiltersProps): React.JSX.Element => {
  const { t } = useTranslation()
  const emptyFilterSupported = useEmptyFilterSupport()
  const { getType } = useDynamicTypeResolver()
  const [_data, _setData] = useState(data)

  const setData = (data: IDynamicFilter[]): void => {
    _setData(data)

    if (onChange !== undefined) {
      onChange(data)
    }
  }

  useEffect(() => {
    _setData(data)
  }, [data])

  /**
   * Classification store filters share one id across groups, keys and the variants of a key, so they
   * are only identified together with their config; every other type is unique by id alone. A scoped
   * row stores the anchor group the picker listed it under, so the scope is part of the identity too -
   * otherwise all three of "this group", "any group" and "all groups" are one row.
   */
  const isSameKeySlot = (candidate: IDynamicFilter, filter: IDynamicFilter): boolean =>
    candidate.id === filter.id &&
    candidate.config?.keyId === filter.config?.keyId &&
    candidate.config?.groupId === filter.config?.groupId &&
    (candidate.config?.variant ?? null) === (filter.config?.variant ?? null)

  const isSameFilter = (candidate: IDynamicFilter, filter: IDynamicFilter): boolean => {
    if (filter.type === 'dataobject.classificationstore') {
      return isSameKeySlot(candidate, filter) && groupScopeOf(candidate.config) === groupScopeOf(filter.config)
    }

    return candidate.id === filter.id
  }

  const withUpdatedFilter = (filter: IDynamicFilter, changes: Partial<IDynamicFilter>): IDynamicFilter[] => {
    const index = _data.findIndex((f) => isSameFilter(f, filter))
    const updatedData = [..._data]
    updatedData[index] = { ...updatedData[index], ...changes }

    return updatedData
  }

  const onFilterChange = (filter: IDynamicFilter, data: any): void => {
    setData(withUpdatedFilter(filter, { data }))
  }

  const onFilterCommit = (filter: IDynamicFilter, data: any): void => {
    const updatedData = withUpdatedFilter(filter, { data })
    setData(updatedData)

    if (onCommit !== undefined) {
      onCommit(updatedData)
    }
  }

  /**
   * Only a filter type of its own knows whether the field can be searched for "no value" and whether it has a value
   * filter next to it. Anything else (or an unknown type) keeps filtering by value only.
   */
  const getOperatorSupport = (filter: IDynamicFilter): { empty: boolean, value: boolean } => {
    if (!emptyFilterSupported) {
      return { empty: false, value: true }
    }

    const fieldFilterType = toFieldFilterType(getType({ target: 'FIELD_FILTER', dynamicTypeIds: [filter.type, filter.frontendType ?? ''] }))

    if (fieldFilterType === null) {
      return { empty: false, value: true }
    }

    return {
      empty: fieldFilterType.isEmptyFilterAvailable(filter.frontendType ?? null),
      value: fieldFilterType.isFilterAvailable(filter.frontendType ?? null)
    }
  }

  const onOperatorChange = (filter: IDynamicFilter, mode: string): void => {
    setData(withUpdatedFilter(filter, { operator: mode === VALUE_MODE ? undefined : mode as FilterOperator }))
  }

  /**
   * Switching the scope rewrites the row rather than replacing it, so what was already entered stays.
   * The name is rebuilt from the new configuration and stored with it, because the stored one is what
   * a reloaded filter is restored from.
   */
  const onGroupScopeChange = (filter: IDynamicFilter, scope: string): void => {
    const config = { ...filter.config, groupScope: scope }
    const translationKey = classificationStoreFilterLabel(config, t)

    setData(withUpdatedFilter(filter, { translationKey, config: { ...config, translationKey } }))
  }

  const renderBody = (filter: IDynamicFilter): React.JSX.Element => {
    const dynamicFilter = (
      <DynamicFilter
        { ...filter }
        onChange={ (data) => { onFilterChange(filter, data) } }
        onCommit={ onCommit === undefined ? undefined : (data) => { onFilterCommit(filter, data) } }
      />
    )

    // Only a row that reads its key across groups has a scope to choose; a row on one group has not.
    const groupScope = groupScopeOf(filter.config)
    // Switching onto a scope a sibling row already holds would make the two one row, which is the
    // collision the scope is in the identity to prevent - so that scope cannot be switched onto.
    const scopesTaken = new Set(
      _data
        .filter((candidate) => candidate !== filter && candidate.type === filter.type && isSameKeySlot(candidate, filter))
        .map((candidate) => groupScopeOf(candidate.config))
    )
    const groupScopeOptions = GROUP_SCOPES.map((scope) => {
      const label = t(`classification-store.filter.group-scope.${scope}`)
      // The row's own scope is never taken from it, so a selector always has its current value to
      // show - even in a filter set that somehow arrived holding two rows of the same scope.
      const taken = scope !== groupScope && scopesTaken.has(scope)

      // A greyed-out option that says nothing is a dead end: the reason rides in the label, as it
      // does for a key type the engine cannot hold (field-definition-multi-value-form-fields).
      return {
        value: scope,
        label: taken ? `${label} – ${t('classification-store.filter.group-scope.already-added')}` : label,
        disabled: taken
      }
    })

    const groupScopeSelect = groupScope === null
      ? null
      : (
        <Select
          aria-label={ t('classification-store.filter.group-scope.label') }
          onChange={ (scope: string) => { onGroupScopeChange(filter, scope) } }
          options={ groupScopeOptions }
          style={ { width: '100%' } }
          value={ groupScope }
        />
        )

    const operatorSupport = getOperatorSupport(filter)

    if (!operatorSupport.empty) {
      return groupScopeSelect === null
        ? dynamicFilter
        : (
          <Flex
            gap="extra-small"
            vertical
          >
            {groupScopeSelect}
            {dynamicFilter}
          </Flex>
          )
    }

    const options = [
      ...(operatorSupport.value ? [{ value: VALUE_MODE, label: t('grid.filter.operator.value') }] : []),
      { value: 'empty', label: t('grid.filter.operator.empty') },
      { value: 'notEmpty', label: t('grid.filter.operator.not-empty') }
    ]

    return (
      <Flex
        gap="extra-small"
        vertical
      >
        {groupScopeSelect}

        <Select
          aria-label={ t('grid.filter.operator.label') }
          onChange={ (mode: string) => { onOperatorChange(filter, mode) } }
          options={ options }
          style={ { width: '100%' } }
          value={ filter.operator ?? VALUE_MODE }
        />

        {operatorSupport.value && (
          // Stays mounted while an operator is picked, so what the editor holds (e.g. selected relations) is still
          // there when going back to the value.
          <div style={ filter.operator === undefined ? undefined : { display: 'none' } }>
            {dynamicFilter}
          </div>
        )}
      </Flex>
    )
  }

  const onLanguageSelectionChanged = (filter: IDynamicFilter, locale: string | null): void => {
    setData(withUpdatedFilter(filter, { locale }))
  }

  const onRemoveClick = (filter: IDynamicFilter): void => {
    setData(_data.filter((f) => !isSameFilter(f, filter)))
  }

  const items: StackListProps['items'] = _data.map((filter) => {
    let key = filter.id

    const isClassificationStore = filter.type === 'dataobject.classificationstore'

    if (isClassificationStore) {
      /**
       * The row's own identity where it has one, so changing a setting of the row - its scope -
       * leaves it the same row to React and its editor stays mounted with what was entered in it.
       * A row stored before rows carried one falls back to its configuration, which still tells
       * two rows of one key apart; the scope has to be in there, or they would share a key.
       */
      const rowId = filterRowIdOf(filter.config)

      key = rowId ?? `${filter.id}-${JSON.stringify({ keyId: filter.config.keyId, groupId: filter.config?.groupId, variant: filter.config?.variant ?? null, groupScope: groupScopeOf(filter.config) })}`
    }

    return {
      id: filter.id,
      key,
      title: filter.id,
      children: <Tooltip title={ filter.nameTooltip }>
        <Tag>{filter.translationKey}</Tag>
      </Tooltip>,
      body: renderBody(filter),
      renderRightToolbar: (
        <Flex gap="mini">
          {filter.localizable === true && (
            <PermissionBasedLanguageSelectionControl
              customKeys={ isClassificationStore ? ['default'] : [] }
              isNullable
              key={ 'language' }
              onChange={ (locale) => { onLanguageSelectionChanged(filter, locale) } }
              value={ filter.locale === undefined ? null : filter.locale }
            />
          )}
          <IconButton
            aria-label={ t('remove') }
            icon={ { value: 'close' } }
            key={ 'remove' }
            onClick={ () => { onRemoveClick(filter) } }
            tooltip={ { title: t('remove') } }
          />
        </Flex>
      )
    }
  })

  return useMemo(() => (
    <StackList items={ items } />
  ), [items])
}
