/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo, useState } from 'react'
import { isArray } from 'lodash'
import { useTranslation } from 'react-i18next'
import { LocalizedKeyIndicator } from './localized-key-indicator'
import { useItem } from '@Pimcore/components/form/item/provider/item/use-item'
import { ObjectComponent } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/object-component'
import { useElementContext } from '@Pimcore/modules/element/hooks/use-element-context'
import {
  type ClassificationStoreCollection2,
  type ClassificationStoreGroupLayout2
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { buildSubGroupSections } from '@Pimcore/modules/data-object/classification-store/utils/sub-group-sections'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Flex } from '@Pimcore/components/flex/flex'
import { Form } from '@Pimcore/components/form/form'
import { Icon } from '@Pimcore/components/icon/icon'
import { useKeyedListContext } from '@Pimcore/components/form/controls/keyed-list/provider/keyed-list/use-keyed-list-value'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { CombinedFieldNameProvider } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/combined-field-name-provider/combined-field-name-provider'
import {
  RestoreInheritanceLocaleContext
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/hooks/restore-inheritance-locale-context'
import { useClassificationStore } from './provider'
import { useLanguageEditPermission } from './hooks/use-language-edit-permission'
import { getHiddenKeyIds } from './utils/hide-empty-data'
import { getKeyLabel, getLevelHeading, isLevelHeadingTranslated } from './utils/key-label'
import { isKeyTooltipTranslated } from './utils/key-tooltip'
import { multiValueMembersOf } from './utils/multi-value-members'
import { useStyles } from './classification-store-item.styles'
import { getKeyCombinedFieldNameParent, getKeyFieldPathParent } from './utils/combined-field-name'

/** The language independent slot every key that is not localized is bound to. */
const LANGUAGE_INDEPENDENT = 'default'

export interface ClassificationStoreItemProps {
  /** Field name of the classification store the group belongs to. */
  classificationStoreName: string
  groupLayout?: ClassificationStoreGroupLayout2
  currentLayoutData: ClassificationStoreGroupLayout2[]
  updateCurrentLayoutData: (value: ClassificationStoreGroupLayout2[]) => void
  /** Hide the keys of this group that carry no data. */
  hideEmptyData?: boolean
  /** Changes whenever hiding is switched back on, to re-evaluate the empty keys. */
  hideEmptyDataRevision?: number
  /** Localization the group is currently edited in ('default' or a language). */
  localizationGroup?: string
  /** Localized flag of the class definition field, which every key without its own inherits. */
  fieldLocalized?: boolean
  /** Hides the delete button, e.g. when the store is not editable. */
  disallowDelete?: boolean
}

export const ClassificationStoreItem = (props: ClassificationStoreItemProps): React.JSX.Element => {
  const {
    classificationStoreName,
    groupLayout,
    currentLayoutData,
    updateCurrentLayoutData,
    hideEmptyData = false,
    hideEmptyDataRevision = 0,
    localizationGroup = LANGUAGE_INDEPENDENT,
    fieldLocalized = false,
    disallowDelete = false
  } = props

  const { name } = useItem()
  const { operations } = useKeyedListContext()
  const { id } = useElementContext()
  const { isNewGroup, isNewKey } = useClassificationStore()
  const canEditLanguage = useLanguageEditPermission()

  const modal = useFormModal()
  const { styles } = useStyles()
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState(false)

  const fieldName: string = isArray(name) ? name[name.length - 1] : name

  // True and false are the key's own decision; a null or absent flag inherits the field's.
  const isKeyLocalized = (key: ClassificationStoreCollection2): boolean => {
    if (key.localized === true) return true
    if (key.localized === false) return false

    return fieldLocalized
  }

  const slotOf = (key: ClassificationStoreCollection2): string =>
    isKeyLocalized(key) ? localizationGroup : LANGUAGE_INDEPENDENT

  // A key bound to a language slot is edited in that language, so it follows the same
  // localizedEdit permission the localized control follows - whether the key resolves to
  // localized through its own flag or through the field's. The language independent slot carries
  // no language for the permission to answer, and the keys bound to it are unaffected.
  const isLocalizationGroupEditable = localizationGroup === LANGUAGE_INDEPENDENT ||
    canEditLanguage(localizationGroup)

  const handleItemDelete = (): void => {
    const updatedLayout = currentLayoutData.filter(item => item.id !== groupLayout?.id)
    updateCurrentLayoutData(updatedLayout)

    operations.remove(String(groupLayout?.id))
  }

  // The group values are read through the keyed-list operations instead of a
  // subscription on purpose: subscribing would re-render the whole group on every
  // keystroke, and a field must not disappear while its value is being cleared.
  // Re-evaluated only when the group layout (also after a configuration refresh), its localization or the hide revision changes.
  const visibleKeys = useMemo(() => {
    const keys = groupLayout?.keys ?? []
    const groupId = groupLayout?.id

    if (!hideEmptyData || groupId === undefined || isNewGroup(String(groupId))) {
      return keys
    }

    // Keys of one group can sit in two slots at once, so each is checked against the values of
    // the slot it is bound to: reading one slot for all of them hid the keys of the other.
    const hiddenKeyIds = new Set(
      [LANGUAGE_INDEPENDENT, localizationGroup].flatMap((slot) => [...getHiddenKeyIds({
        keys: keys.filter((key) => slotOf(key) === slot),
        groupValue: operations.getValue([String(groupId), slot])
      })])
    )

    return keys.filter((key) => !hiddenKeyIds.has(key.id) || isNewKey(String(groupId), String(key.id)))
  }, [groupLayout, hideEmptyData, hideEmptyDataRevision, localizationGroup, fieldLocalized, operations, isNewGroup, isNewKey])

  // The layout lists its sub groups in the order the backend put them in, which is the order
  // their first key appears in; it is never re-sorted here. A group layout that carries none
  // keeps rendering its keys as one flat list.
  const subGroupSections = useMemo(() => {
    const subGroups = groupLayout?.subGroups ?? []

    if (subGroups.length === 0) {
      return undefined
    }

    return buildSubGroupSections({
      items: visibleKeys,
      getSubGroup: (key) => key.subGroup,
      order: subGroups.map((subGroup) => subGroup.identifier)
    })
  }, [groupLayout, visibleKeys])

  // A heading that did not come from a stored label row is the technical name, which is read
  // through the translations the way a key label is; one that did is already in the language asked
  // for and must be left alone.
  const headingTextOf = (level: { name: string, title?: string | null, titleTranslated?: boolean }): string =>
    isLevelHeadingTranslated(level) ? getLevelHeading(level) : t(getLevelHeading(level))

  const subGroupHeadings = useMemo(
    () => new Map((groupLayout?.subGroups ?? []).map((subGroup) => [subGroup.identifier, headingTextOf(subGroup)])),
    [groupLayout, t]
  )

  const headingOf = (identifier: string | null): string => {
    if (identifier === null) {
      return t('classification-store.no-sub-group')
    }

    return subGroupHeadings.get(identifier) ?? identifier
  }

  const labelOf = (item: ClassificationStoreCollection2): React.ReactNode => {
    const label = getKeyLabel(item)

    if (!isKeyLocalized(item)) {
      return label
    }

    // Translated here: the field label only translates a plain string, so a node would render raw.
    // A title the backend resolved from a label row already carries the requested language.
    return (
      <Flex
        align='center'
        gap='extra-small'
      >
        { item.titleTranslated === true ? label : t(label) }
        <LocalizedKeyIndicator />
      </Flex>
    )
  }

  // Each key carries its own slot, so a key that is not localized stays on the language
  // independent one whichever localization the field level control shows.
  const renderKey = (item: ClassificationStoreCollection2): React.JSX.Element => {
    const slot = slotOf(item)
    const definition = item.definition as { noteditable?: boolean | null } | undefined
    // Whatever the definition itself forbids stays forbidden; the language permission only adds to it.
    const isReadOnly = definition?.noteditable === true ||
      (slot !== LANGUAGE_INDEPENDENT && !isLocalizationGroupEditable)

    return (
      <Form.Group
        key={ item.id }
        name={ [slot] }
      >
        {/* the restore permission check reads the locale of the key it is offered for */}
        <RestoreInheritanceLocaleContext.Provider value={ slot === LANGUAGE_INDEPENDENT ? undefined : slot }>
          <ObjectComponent
            { ...item.definition }
            { ...multiValueMembersOf(item) }
            name={ item.id }
            noteditable={ isReadOnly }
            technicalName={ item.name }
            title={ labelOf(item) }
            titleTranslated={ item.titleTranslated }
            tooltipTranslated={ isKeyTooltipTranslated(item) }
          />
        </RestoreInheritanceLocaleContext.Provider>
      </Form.Group>
    )
  }

  const combinedFieldNameParent = useMemo(
    () => getKeyCombinedFieldNameParent(classificationStoreName, groupLayout?.id ?? ''),
    [classificationStoreName, groupLayout?.id]
  )

  const fieldPathParent = useMemo(
    () => getKeyFieldPathParent(classificationStoreName, groupLayout?.id ?? ''),
    [classificationStoreName, groupLayout?.id]
  )

  const handleClose: (e: React.MouseEvent<HTMLButtonElement>) => void = (e) => {
    e.stopPropagation()

    modal.confirm({
      content: (
        <span>{t('element.delete.confirmation.text')}</span>
      ),
      okText: t('yes'),
      cancelText: t('no'),
      onOk: () => { handleItemDelete() }
    })
  }

  // one expression, read by the button's accessible name and by its visible text alike
  const heading = groupLayout === undefined ? undefined : headingTextOf(groupLayout)

  return useMemo(() => {
    return (
      <div className={ collapsed ? styles.groupPanelCollapsed : styles.groupPanel }>
        <div className={ [styles.groupHeaderRow, !collapsed && styles.groupHeaderRowExpanded].filter(Boolean).join(' ') }>
          <button
            aria-expanded={ !collapsed }
            aria-label={ `Collapse or expand ${heading ?? ''}` }
            className={ styles.groupHeading }
            onClick={ () => { setCollapsed((prev) => !prev) } }
            type='button'
          >
            { heading }
            <Icon value={ collapsed ? 'chevron-down' : 'chevron-up' } />
          </button>
          <span style={ { flex: 1 } } />
          { !disallowDelete && (
            <IconButton
              aria-label={ t('delete') }
              className={ styles.deleteButton }
              icon={ { value: 'trash' } }
              onClick={ handleClose }
              tooltip={ { title: t('delete') } }
            />
          ) }
        </div>
        { !collapsed && (
        <CombinedFieldNameProvider
          combinedFieldNameParent={ combinedFieldNameParent }
          fieldPathParent={ fieldPathParent }
        >
          <div className={ styles.fieldGap }>
            { subGroupSections === undefined
              ? visibleKeys.map(renderKey)
              : subGroupSections.map((section) => (
                <section
                  aria-label={ headingOf(section.identifier) }
                  className={ styles.subGroupSection }
                  key={ section.identifier ?? '' }
                >
                  <div className={ styles.subGroupHeading }>{ headingOf(section.identifier) }</div>
                  <div className={ styles.fieldGap }>
                    { section.items.map(renderKey) }
                  </div>
                </section>
                )) }
          </div>
        </CombinedFieldNameProvider>
        ) }
      </div>
    )
    // `t` is a dependency: the memo retains the key titles, the sub-group headings, the indicator
    // tooltip and the accessible labels as already translated nodes, and i18next hands out a new
    // `t` when the interface language changes. Without it the group kept serving the previous
    // language until one of the others happened to move.
  }, [groupLayout, id, fieldName, currentLayoutData, visibleKeys, subGroupSections, disallowDelete, localizationGroup, fieldLocalized, isLocalizationGroupEditable, t, combinedFieldNameParent, fieldPathParent, collapsed])
}
