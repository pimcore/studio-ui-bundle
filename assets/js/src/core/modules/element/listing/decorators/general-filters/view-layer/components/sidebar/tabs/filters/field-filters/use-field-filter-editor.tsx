/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isEmpty } from 'lodash'
import { useMessage } from '@Pimcore/components/message/useMessage'
import { useDynamicTypeResolver } from '@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver'
import { type AvailableColumn, buildColumnPickerGroups, resolveColumnTranslationKey } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { type ColumnPickerGroup } from '@Pimcore/components/column-picker/column-picker.types'
import { type FieldFiltersProps } from '@Pimcore/components/field-filters/field-filters'
import { useDraftFilterValues } from '../../../../../../element-filters'
import { type FieldFilter } from '../../../../../../context-layer/provider/field-filters/field-filters-provider'
import { useClassificationStoreModal } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/provider/classifcation-store-modal-provider'
import { useClassDefinitionSelectionOptional } from '@Pimcore/modules/data-object/listing/decorator/class-definition-selection/context-layer/provider/use-class-definition-selection'
import { TabId } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/types'
import { type ClassificationStoreModalProps } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/components/classification-store-modal/classification-store-modal'
import { hasFieldDefinition } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/has-field-definition'
import { useFilterableColumns } from '../../../../../../search-modes/use-filterable-columns'
import { getKeyLabel } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/utils/key-label'
import { groupPrefixedLabel } from '@Pimcore/modules/data-object/classification-store/utils/group-prefixed-label'
import { type ClassificationStoreGroupScope } from '@Pimcore/modules/data-object/classification-store/utils/group-scope'
import { type ClassificationStoreKeySelection } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { keyFilterTypeOf } from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/utils/key-filter-type'
import { isNonEmptyString } from '@Pimcore/utils/type-utils'
import { type FilterOperator } from '@Pimcore/components/dynamic-filter/filter-operator'
import { toFieldFilterType } from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/utils/to-field-filter-type'
import { classificationStoreFilterSlots, filterSlotId } from './classification-store-filter-slots'

// The field filter a classification store key's own type is resolved through, as for any data object field.
const CLASSIFICATION_STORE_KEY_FILTER_TYPE = 'dataobject.adapter'

export interface UseFieldFilterEditorProps {
  /**
   * Applies the given field filters right away, i.e. what the "Apply" button does. Injected
   * because applying in the listing is more than a store write - it also resets paging and
   * flags the data layer - and only the panel knows the rest of the values to apply.
   */
  onCommit: (fieldFilters: FieldFilter[]) => void
}

export interface UseFieldFilterEditorReturn {
  filters: FieldFiltersProps['data']
  onFilterChange: NonNullable<FieldFiltersProps['onChange']>
  onFilterCommit: NonNullable<FieldFiltersProps['onCommit']>
  columnGroups: Array<ColumnPickerGroup<AvailableColumn>>
  handleColumnClick: (column: AvailableColumn) => void
}

/**
 * Encapsulates the field-filter editor state and the "add field filter" logic
 * so the list (rendered in the panel content) and the add control (rendered in
 * the bottom toolbar) can share a single source of truth.
 */
export const useFieldFilterEditor = ({ onCommit }: UseFieldFilterEditorProps): UseFieldFilterEditorReturn => {
  const { t } = useTranslation()
  const messageApi = useMessage()
  // includes the draft search mode's columns, so a mode picked in the panel can be filtered on
  const availableColumns = useFilterableColumns('draft')
  const { getType } = useDynamicTypeResolver()
  const { fieldFilters, setFieldFilters } = useDraftFilterValues()
  const { openModal } = useClassificationStoreModal({ onUpdate: onAddClassificationStoreColumn })
  const classDefinitionContext = useClassDefinitionSelectionOptional()

  const initialFilters: FieldFiltersProps['data'] = useMemo(() => {
    const _initialFilters: FieldFiltersProps['data'] = []

    for (const filter of fieldFilters) {
      const currentColumn = availableColumns.find((column) => column.key === filter.key)

      if (currentColumn === undefined) {
        continue
      }

      _initialFilters.push({
        id: `${filter.key}`,
        translationKey: filter.meta?.translationKey ?? filter.key,
        data: filter.filterValue,
        operator: filter.operator,
        type: filter.type,
        frontendType: currentColumn?.frontendType,
        localizable: currentColumn?.localizable,
        locale: filter?.locale,
        config: filter.meta ?? currentColumn?.config,
        nameTooltip: currentColumn?.group !== undefined ? Array.isArray(currentColumn.group) ? currentColumn.group.join('/') : undefined : undefined
      })
    }

    return _initialFilters
  }, [fieldFilters, availableColumns])

  const [filters, setFilters] = useState<FieldFiltersProps['data']>(initialFilters)

  const reportsFilter = (dynamicTypeIds: string[], frontendType: string | null): boolean => {
    const dynamicType = toFieldFilterType(getType({ target: 'FIELD_FILTER', dynamicTypeIds }))

    if (dynamicType === null) {
      return false
    }

    // This panel applies the empty operator, so a field without a value filter is available as well as soon as it can
    // be searched for "no value"
    return dynamicType.isFilterAvailable(frontendType) || dynamicType.isEmptyFilterAvailable(frontendType)
  }

  /**
   * A classification store key is a data object field definition, so its filter is resolved the way a
   * column's is: through the object adapter, whose `isFilterAvailable` answers from the object data
   * registry that the classification store filter itself reads when it transforms the filter.
   */
  const keyReportsFilter = (fieldtype: string): boolean => reportsFilter([CLASSIFICATION_STORE_KEY_FILTER_TYPE, fieldtype], fieldtype)

  /**
   * A configured empty title is a valid key state, so every level is tested for a non-empty string
   * rather than for null - the same rule as the shared `getKeyLabel`, which this delegates to for
   * the title/name pair. The id is the last resort, so the message always names the skipped key,
   * and the group half goes in front of whichever rung named it.
   */
  const keyLabel = (item: ClassificationStoreKeySelection, groupScope?: ClassificationStoreGroupScope): string => {
    const label = getKeyLabel({ name: item.name, title: item.title ?? null })
    // the schema publishes a key's layout definition as free-form JSON; only its title is read here
    const definitionTitle = (item.definition as { title?: unknown }).title
    const keyHalf = isNonEmptyString(label)
      ? label
      : (isNonEmptyString(definitionTitle) ? definitionTitle : String(item.id))

    // named the way the row it did not get would have been, so the message matches the rows beside it
    return groupPrefixedLabel(groupScope === undefined ? item : { ...item, groupScope }, keyHalf, t)
  }

  const toFieldFilters = (data: FieldFiltersProps['data']): FieldFilter[] => data.map((filter) => ({
    key: filter.id,
    filterValue: filter.data,
    operator: filter.operator,
    type: filter.type,
    locale: filter.locale,
    meta: {
      translationKey: filter.translationKey,
      ...filter.config ?? {}
    }
  }))

  const onFilterChange: UseFieldFilterEditorReturn['onFilterChange'] = (data) => {
    setFilters(data)
    setFieldFilters(toFieldFilters(data))
  }

  const onFilterCommit: UseFieldFilterEditorReturn['onFilterCommit'] = (data) => {
    setFilters(data)
    const fieldFilters = toFieldFilters(data)
    setFieldFilters(fieldFilters)
    onCommit(fieldFilters)
  }

  useEffect(() => {
    setFilters(initialFilters)
  }, [initialFilters])

  function onAddClassificationStoreColumn (data): void {
    const column = availableColumns.find((col) => col.key === data.modalContext.fieldName)

    if (column === undefined) {
      throw new Error(`Could not find column configuration for field filter with key ${data.modalContext.fieldName}`)
    }

    // Which tab the selection came from is the only thing that says whether the key is to be read in
    // one group or across them: both tabs report the same key payload, under an anchor group. The
    // row starts on the wider of the two scopes and its own selector narrows it.
    const groupScope: ClassificationStoreGroupScope | undefined = data.type === TabId.KeysAcrossGroups ? 'any' : undefined

    // A key whose type reports no grid filter is not offered one; filters already saved are untouched.
    const filterableItems: ClassificationStoreKeySelection[] = []
    const skippedKeyNames: string[] = []

    for (const item of data.data as ClassificationStoreKeySelection[]) {
      if (keyReportsFilter(keyFilterTypeOf(item.definition))) {
        filterableItems.push(item)
      } else {
        skippedKeyNames.push(keyLabel(item, groupScope))
      }
    }

    // A shorter list than the selection must not be a silent one: name the keys that got no filter.
    if (!isEmpty(skippedKeyNames)) {
      void messageApi.info(t('classification-store.keys-without-field-filter', { keyNames: skippedKeyNames.join(', ') }))
    }

    const newFilters = filterableItems.flatMap((item) => classificationStoreFilterSlots(column, item, t, groupScope))

    setFilters((prevFilters) => {
      // Prevent duplicates in case the user added the same classification store column twice
      const prevFilterIds = prevFilters.map(filterSlotId)

      return [
        ...prevFilters,
        ...newFilters.filter((filter) => !prevFilterIds.includes(filterSlotId(filter)))
      ]
    })
  }

  const handleClassificationStoreClick = (column: AvailableColumn): void => {
    if (!hasFieldDefinition(column.config) || classDefinitionContext === undefined) {
      throw new Error('Column configuration is missing field definition or class definition context is undefined')
    }

    openModal({
      ...column.config.fieldDefinition as ClassificationStoreModalProps,
      fieldName: column.key,
      // Keys across groups lists each key once and filters it in the groups it is assigned to, which
      // is what a search over a key wants; Group by Key stays for a search narrowed to one group.
      allowedTabs: [TabId.GroupByKey, TabId.KeysAcrossGroups]
    })
  }

  const handleColumnClick = (column: AvailableColumn): void => {
    if (column.type === 'dataobject.classificationstore' && classDefinitionContext !== undefined) {
      handleClassificationStoreClick(column)
      return
    }

    // Fields without a value filter can only be searched for "no value" / "any value"
    const fieldFilterType = toFieldFilterType(getType({ target: 'FIELD_FILTER', dynamicTypeIds: [column.type, column.frontendType!] }))
    const operator: FilterOperator | undefined = fieldFilterType?.isFilterAvailable(column.frontendType ?? null) === false ? 'empty' : undefined

    const newFilter: FieldFiltersProps['data'][number] = {
      data: undefined,
      operator,
      translationKey: t(resolveColumnTranslationKey(column)),
      id: column.key,
      type: column.type,
      frontendType: column.frontendType,
      localizable: column.localizable,
      locale: column.locale,
      config: column.config,
      nameTooltip: column?.group !== undefined ? Array.isArray(column.group) ? column.group.join('/') : undefined : undefined
    }

    const nextFilters = [...filters, newFilter]
    setFilters(nextFilters)

    // A filter that already has its operator is complete, so it has to reach the draft filters right away. Any other
    // filter only gets there once its value is entered.
    if (operator !== undefined) {
      setFieldFilters(toFieldFilters(nextFilters))
    }
  }

  const availableFilterColumns = useMemo(() => availableColumns.filter((column) => {
    if (column.type === 'dataobject.classificationstore' && classDefinitionContext !== undefined) {
      return true
    }

    if (filters.some((filter) => filter.id === column.key)) {
      return false
    }

    return reportsFilter([column.type, column.frontendType!], column.frontendType ?? null)
  }), [availableColumns, filters])

  const columnGroups = useMemo(
    () => buildColumnPickerGroups(availableFilterColumns, t),
    [availableFilterColumns, t]
  )

  return { filters, onFilterChange, onFilterCommit, columnGroups, handleColumnClick }
}
