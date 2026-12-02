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
import { Alert } from 'antd'
import { useTheme } from 'antd-style'
import { isEqual, isNil, omit } from 'lodash'
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { Form } from '@Pimcore/components/form/form'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Tag } from '@Pimcore/components/tag/tag'
import { Text } from '@Pimcore/components/text/text'
import { Title } from '@Pimcore/components/title/title'
import { useInjection } from '@Pimcore/app/depency-injection'
import { serviceIds } from '@Pimcore/app/config/services/service-ids'
import { useNumberedList } from '@Pimcore/components/form/controls/numbered-list/provider/numbered-list/use-numbered-list'
import { DataComponent } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/data-component'
import {
  type ClassificationStoreMultiValueDefinition,
  type ClassificationStoreMultiValueEntry,
  type ClassificationStoreCollection2
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { type DynamicTypeObjectDataRegistry } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/dynamic-type-object-data-registry'
import { SuppressEmptyFieldLabelProvider } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/suppress-empty-field-label-provider'
import { MULTI_VALUE_OWN_KEYS } from '@Pimcore/modules/field-definitions/dynamic-types/types/data/multiValue/multi-value-own-keys'
import { CLASSIFICATION_STORE_WRAPPER_TYPES } from '@Pimcore/modules/field-definitions/dynamic-types/utils/classification-store-key-types'
import {
  buildSlots,
  declaredVariantsOf,
  indexesOf,
  isReadableValue,
  orderEntries,
  seedEmptySlots,
  slotKeyOf,
  type MultiValueSlot
} from './multi-value-slots'

export interface MultiValueEditorProps extends ClassificationStoreMultiValueDefinition, Pick<ClassificationStoreCollection2, 'variants' | 'defaultVariant' | 'defaultVariantLabel'> {
  noteditable?: boolean | null
  value?: unknown
  onChange?: (value: ClassificationStoreMultiValueEntry[]) => void
  /** The dot notation of the KEY, "<store>.<groupId>.<keyId>": the delegate addresses the backend under it, not under the `v` its input is bound to. */
  combinedFieldName?: string
}

interface SlotsProps extends MultiValueEditorProps {
  delegateDatatype: string
}

/** The members of the definition that are the delegate's own settings: the dialog writes them at the top level, beside the key's own. */
const delegateSettingsOf = (props: Record<string, unknown>): Record<string, unknown> =>
  omit(props, [...MULTI_VALUE_OWN_KEYS, 'value', 'onChange', 'noteditable', 'slot', 'index'])

/** One entry's input: the delegate type's own widget, bound to the `v` member of the entry at `index`. */
const EntryInput = ({ index, ...props }: SlotsProps & { index: number }): React.JSX.Element => (
  <Form.Group name={ index }>
    <SuppressEmptyFieldLabelProvider>
      <DataComponent
        { ...delegateSettingsOf(props) }
        { ...props.delegate }
        combinedFieldName={ props.combinedFieldName }
        datatype='data'
        fieldType={ props.delegateDatatype }
        name='v'
        noteditable={ props.noteditable === true }
        title=''
        tooltip=''
      />
    </SuppressEmptyFieldLabelProvider>
  </Form.Group>
)

const storedValueText = (value: unknown): string => typeof value === 'string' ? value : JSON.stringify(value)

const LABEL_WIDTH = 168

/**
 * Horizontal variant row: label on the left, input in the center, trash on the right.
 * Each slot is one row inside the shared bordered container.
 */
const SlotRow = ({ slot, isFirst, ...props }: SlotsProps & { slot: MultiValueSlot, isFirst: boolean }): React.JSX.Element => {
  const { t } = useTranslation()
  const token = useTheme()
  const objectDataRegistry = useInjection<DynamicTypeObjectDataRegistry>(serviceIds['DynamicTypes/ObjectDataRegistry'])
  const { values, operations } = useNumberedList()
  const entries = values as ClassificationStoreMultiValueEntry[]
  const indexes = indexesOf(entries, slot)
  const isEditable = props.noteditable !== true
  const hasVariants = declaredVariantsOf(props.variants).length > 0
  const label = slot.label ?? (hasVariants || !slot.declared ? t('classification-store.multi-value.default-variant') : null)

  const canReadEntry = (index: number): boolean => objectDataRegistry.getDynamicType(props.delegateDatatype).canReadValue(entries[index].v)

  const clear = (index: number): void => {
    if (slot.declared && indexes.length === 1) {
      operations.update([index, 'v'], null, false)
      return
    }

    operations.remove(index)
  }

  return (
    <>
      {indexes.map((index, position) => (
        <div
          key={ `${slotKeyOf(slot)}-${position}` }
          style={ {
            display: 'flex',
            alignItems: 'flex-start',
            gap: token.marginSM,
            padding: `${token.paddingXS}px 0`,
            ...(!isFirst || position > 0 ? { borderTop: `1px solid ${token.colorBorderSecondary}` } : {})
          } }
        >
          {/* Label column */}
          <div style={ {
            width: LABEL_WIDTH,
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            minHeight: token.controlHeight,
            padding: '2px 0'
          } }>
            {label !== null && (
              <h6
                style={ {
                  margin: 0,
                  fontSize: token.fontSize,
                  lineHeight: '16px',
                  color: token.colorTextSecondary,
                  fontWeight: 400,
                  minWidth: 0,
                  overflowWrap: 'anywhere'
                } }
                title={ label }
              >{label}</h6>
            )}
            {!slot.declared && <Tag style={ { marginLeft: 4 } }>{t('classification-store.multi-value.not-declared')}</Tag>}
          </div>

          {/* Input column */}
          <div style={ { flex: 1, minWidth: 0 } }>
            {canReadEntry(index)
              ? (
                <EntryInput
                  { ...props }
                  index={ index }
                />
                )
              : (
                <Flex align='center' gap='extra-small'>
                  <Text>{storedValueText(entries[index].v)}</Text>
                  <Text type='warning'>{t('classification-store.multi-value.unreadable-entry')}</Text>
                </Flex>
                )}
          </div>

          {/* Delete column */}
          {isEditable && (
            <div style={ { flex: 'none', display: 'flex', alignItems: 'center', minHeight: token.controlHeight } }>
              <IconButton
                icon={ { value: 'trash' } }
                onClick={ () => { clear(index) } }
                size='small'
                tooltip={ { title: t('delete') } }
                type='text'
              />
            </div>
          )}
        </div>
      ))}
    </>
  )
}

const MV_STYLE_ID = 'mv-slots-style'

const Slots = (props: SlotsProps): React.JSX.Element => {
  const { values } = useNumberedList()
  const token = useTheme()
  const entries = values as ClassificationStoreMultiValueEntry[]
  const slots = buildSlots(props.variants, entries, props)

  // Inject a scoped style that removes the Form.Item label padding and margin inside the multivalue slots container.
  useEffect(() => {
    if (!document.getElementById(MV_STYLE_ID)) {
      const style = document.createElement('style')
      style.id = MV_STYLE_ID
      style.textContent = '.mv-slots .ant-form-item-label{padding:0!important}.mv-slots .ant-form-item{margin-bottom:0!important}.mv-slots .virtual-item__label{display:none!important}'
      document.head.appendChild(style)
    }
  }, [])

  return (
    <div
      className="mv-slots"
      style={ {
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderFieldset}`,
        borderRadius: token.borderRadius,
        padding: `2px ${token.paddingSM}px`,
        display: 'flex',
        flexDirection: 'column',
        maxWidth: '100%'
      } }
    >
      {slots.map((slot, index) => (
        <SlotRow
          { ...props }
          isFirst={ index === 0 }
          key={ slotKeyOf(slot) }
          slot={ slot }
        />
      ))}
    </div>
  )
}

const withoutEmpty = (list: ClassificationStoreMultiValueEntry[]): ClassificationStoreMultiValueEntry[] =>
  list.filter((entry) => !isNil(entry) && !isNil(entry.v))

/** What the control holds and the stored entries it was written over, which is what says whether it still stands. */
interface MultiValueDraft {
  list: ClassificationStoreMultiValueEntry[]
  over: ClassificationStoreMultiValueEntry[]
}

/** The value of a key of type `multiValue`: entries held as a list, shown in one slot per variant. */
export const MultiValueEditor = (props: MultiValueEditorProps): React.JSX.Element => {
  const { t } = useTranslation()
  const objectDataRegistry = useInjection<DynamicTypeObjectDataRegistry>(serviceIds['DynamicTypes/ObjectDataRegistry'])
  const entries = useMemo(() => orderEntries(props.value), [props.value])
  // A slot that has no value stored is seeded as an empty entry, so the list's initial value already is what the inputs register.
  const base = useMemo(
    () => seedEmptySlots(props.variants, entries, props),
    [entries, props.variants, props.defaultVariant, props.defaultVariantLabel]
  )
  // What the control holds, empty rows included: only the payload leaves them out, so a row still being worked on survives the value coming back.
  const [draft, setDraft] = useState<MultiValueDraft | null>(null)
  // A draft stands while the value it was written over is still the stored one, or has come back as what it wrote: a row being typed into is a divergence by definition, and only a value changed elsewhere takes over from it.
  const standing = draft !== null &&
    (isEqual(draft.over, entries) || isEqual(withoutEmpty(draft.list), withoutEmpty(entries)))
  const seeded = standing ? draft.list : base
  const delegateDatatype = props.delegateDatatype

  if (isNil(delegateDatatype) || delegateDatatype === '') {
    return (
      <Alert
        message={ t('classification-store.multi-value.no-delegate') }
        type='warning'
      />
    )
  }

  if (!objectDataRegistry.hasDynamicType(delegateDatatype) || CLASSIFICATION_STORE_WRAPPER_TYPES.includes(delegateDatatype)) {
    return (
      <Alert
        message={ t('classification-store.multi-value.unknown-delegate', { type: delegateDatatype }) }
        type='warning'
      />
    )
  }

  // A value stored before the key declared itself a multiValue is not a list: say so rather than show it as no value, and write nothing over it.
  if (!isReadableValue(props.value)) {
    return (
      <Alert
        message={ t('classification-store.multi-value.unreadable-value') }
        type='warning'
      />
    )
  }

  // An entry holding nothing is left out of what is written, which is how a cleared slot is cleared.
  // What equals the value already held is not a change: the list registers the fields it mounts, and that is not an edit.
  const emit = (list: ClassificationStoreMultiValueEntry[]): void => {
    setDraft({ list, over: entries })

    const kept = withoutEmpty(list)

    if (!isEqual(kept, withoutEmpty(entries))) {
      props.onChange?.(kept)
    }
  }

  return (
    <Form.NumberedList
      onChange={ emit }
      value={ seeded }
    >
      <Slots
        { ...props }
        delegateDatatype={ delegateDatatype }
      />
    </Form.NumberedList>
  )
}
