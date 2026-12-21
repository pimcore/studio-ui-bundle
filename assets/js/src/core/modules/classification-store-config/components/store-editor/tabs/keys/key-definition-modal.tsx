/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { OptionLabelsModal } from '../shared/option-labels-modal'
import { holdsOptions } from '../shared/option-key-types'
import { LocalizeOptionsAction } from './localize-options-action'
import { draftVocabulary, type DraftSelectOption } from '../shared/draft-vocabulary'
import { ConfiguredOptionsActionProvider } from '@Pimcore/modules/field-definitions/dynamic-types/components/field-definition-options-source-fields/configured-options-action-context'
import { Modal } from '@Pimcore/components/modal/modal'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { Flex } from '@Pimcore/components/flex/flex'
import { Segmented } from '@Pimcore/components/segmented/segmented'
import { Switch } from '@Pimcore/components/switch/switch'
import { Text } from '@Pimcore/components/text/text'
import { MULTI_VALUE_OWN_KEYS } from '@Pimcore/modules/field-definitions/dynamic-types/types/data/multiValue/multi-value-own-keys'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import { AreaProvider } from '@Pimcore/modules/field-definitions/components/editor/area-provider'
import { SettingsProvider } from '@Pimcore/modules/field-definitions/components/editor/settings-provider'
import { LayoutProvider, useLayout } from '@Pimcore/modules/field-definitions/components/editor/items/detail/layout-provider'
import { LayoutForm } from '@Pimcore/modules/field-definitions/components/editor/items/detail/content/layout-form'
import { type DynamicTypeFieldDefinitionRegistry } from '@Pimcore/modules/field-definitions/dynamic-types/dynamic-type-field-definition-registry'
import { serviceIds, useInjection } from '@sdk/app'
import {
  type ClassificationStoreConfigurationKeyDetail,
  type ClassificationStoreConfigurationKeyUpdate,
  type ClassificationStoreKeyDefinition,
  type ClassificationStoreOptionLabelWrite,
  type ClassificationStoreVariantLayout,
  useClassificationStoreConfigurationKeyUpdateMutation,
  useClassificationStoreOptionLabelUpdateMutation
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { type Layout } from '@Pimcore/modules/field-definitions/utils/layout-provider-factory'
import { Form, type formInstanceType } from '@sdk/components'
import { Alert, Spin } from 'antd'
import { MultiValueEngineContext } from '@Pimcore/modules/field-definitions/dynamic-types/types/data/multiValue/multi-value-engine-context'
import {
  getMultiValueRefusals,
  narrowsDeclaration,
  type MultiValueRefusal
} from '@Pimcore/modules/field-definitions/dynamic-types/types/data/multiValue/multi-value-refusals'

interface IKeyDefinitionModalProps {
  open: boolean
  keyDetail: ClassificationStoreConfigurationKeyDetail | undefined
  onClose: () => void
  onSaved: () => void
  /** What the engine of the key's store reports it can hold; the delegate picker of a multiValue key reads it. */
  engineCapabilities?: readonly string[] | null
  /**
   * Re-reads the key's collection page from the server, once per opening. Resolves false when the
   * read failed, having reported it — the dialog then closes rather than editing the cached row.
   */
  reloadKey?: () => Promise<boolean>
}

/**
 * Stable module-level area constant to avoid creating a new array reference on every render.
 */
const AREA = ['classification-store']

const INHERIT = 'inherit'
const MULTI_VALUE = 'multiValue'

/**
 * The dialog writes the delegate's own settings at the top level of the blob, and core builds the
 * delegate from the blob's `delegate` member alone: the settings are packed into it here.
 */
const withDelegateMember = (definition: ClassificationStoreKeyDefinition): ClassificationStoreKeyDefinition => {
  const record = definition as Record<string, unknown>
  const settings = Object.fromEntries(
    Object.entries(record).filter(([key, value]) => !MULTI_VALUE_OWN_KEYS.has(key) && value !== undefined)
  )

  const packed: ClassificationStoreKeyDefinition = {
    ...definition,
    // Built from the current settings alone: on open the dialog hoists every delegate member to the top level, and a delegate type change clears the old ones there, so merging the stored `delegate` back would resurrect them.
    delegate: settings,
    // Names are saved trimmed: entries address a variant by its trimmed name.
    variants: Array.isArray(definition.variants)
      ? (definition.variants as ClassificationStoreVariantLayout[]).map((variant) =>
          typeof variant?.name === 'string' ? { ...variant, name: variant.name.trim() } : variant)
      : definition.variants
  }

  return packed
}

/**
 * The option values a definition declares, or null where it declares no option list at all.
 *
 * Null is not "declares none": a blob without an `options` array says nothing about which values
 * exist — a key whose list comes from a provider is the case the server itself answers null for —
 * and reading that silence as an empty vocabulary would throw the user's labels away.
 */
const declaredOptionValues = (definition: ClassificationStoreKeyDefinition | null): Set<string> | null => {
  const options: unknown = definition?.options

  if (!Array.isArray(options)) return null

  const entries = options as Array<DraftSelectOption | null | undefined>
  const declared = new Set<string>()

  entries.forEach((option) => {
    const value = option?.value
    // The same address the editor writes to: an option with no value carries no label at all.
    if (value === null || value === undefined || String(value) === '') return

    declared.add(String(value))
  })

  return declared
}

/**
 * The pending writes the definition being saved can carry.
 *
 * A label applied for an option that is then removed or renamed in the form before the outer save
 * names a value the saved key no longer declares, and the endpoint refuses it. A refused write is
 * kept pending for the next save — and the editor no longer renders that value, so nothing could
 * ever clear it again. It is dropped here instead, which loses nothing: writing the key prunes the
 * stored rows of every value it no longer declares, in the same transaction.
 *
 * An empty label is the removal of a stored row, so it is kept wherever its option still exists.
 */
const sendableOptionLabels = (
  pending: ClassificationStoreOptionLabelWrite[],
  definition: ClassificationStoreKeyDefinition | null
): ClassificationStoreOptionLabelWrite[] => {
  const declared = declaredOptionValues(definition)

  if (declared === null) return pending

  return pending.filter((write) => declared.has(write.optionValue))
}

const LOCALIZED = 'localized'
const NOT_LOCALIZED = 'not-localized'

type KeyLocalization = typeof INHERIT | typeof LOCALIZED | typeof NOT_LOCALIZED

/** The stored tri-state as the control shows it: a null or absent flag inherits the class field's. */
const localizationOf = (localized: boolean | null | undefined): KeyLocalization => {
  if (localized === true) return LOCALIZED
  if (localized === false) return NOT_LOCALIZED

  return INHERIT
}

/** What the control sends: an explicit null for inherit, so the stored flag is cleared. */
const localizedValueOf = (localization: KeyLocalization): boolean | null => {
  if (localization === LOCALIZED) return true
  if (localization === NOT_LOCALIZED) return false

  return null
}

/** Whether a transition can leave values in other languages unreachable. */
const putsOtherLanguagesAtRisk = (from: KeyLocalization, to: KeyLocalization): boolean =>
  to !== from && to !== LOCALIZED && from !== NOT_LOCALIZED

/** Context so the localization section re-renders independently of the memoized form tree. */
interface KeyLocalizationContextValue {
  localization: KeyLocalization
  setLocalization: (value: KeyLocalization) => void
}
const KeyLocalizationContext = createContext<KeyLocalizationContextValue | null>(null)

/** Standalone component that reads localization state from context — not from a captured closure. */
const KeyLocalizationSection = (): React.JSX.Element => {
  const { t } = useTranslation()
  const ctx = useContext(KeyLocalizationContext)!
  const { localization, setLocalization } = ctx

  return (
    <Flex
      gap='extra-small'
      vertical
    >
      <Switch
        checked={ localization !== INHERIT }
        labelRight={ t('classification-store.key-localization') }
        onChange={ (checked) => { setLocalization(checked ? NOT_LOCALIZED : INHERIT) } }
      />
      {localization === INHERIT
        ? (
          <Text type="secondary">{t('classification-store.key-localization.inherit-description')}</Text>
          )
        : (
          <>
            <Flex
              align='center'
              gap='small'
              wrap
            >
              <Text>{t('classification-store.key-localization.values-are')}</Text>
              <Segmented
                onChange={ (value: string) => { setLocalization(value as KeyLocalization) } }
                options={ [
                  { value: LOCALIZED, label: t('classification-store.key-localization.localized') },
                  { value: NOT_LOCALIZED, label: t('classification-store.key-localization.not-localized') }
                ] }
                value={ localization }
              />
            </Flex>
            <Text type="secondary">{t('classification-store.key-localization.override-description')}</Text>
          </>
          )}
    </Flex>
  )
}

/**
 * Inner component that sets currentFieldDefinitionId once structure is ready
 * and exposes getLayout and the form to the parent via callback refs.
 *
 * The form instance is created here rather than in the dialog, so that it lives exactly as long
 * as the dialog body: a form kept across openings would carry the values of the key edited
 * before into the next one, because a remounted form merges its own store over the new
 * initial values.
 */
const KeyDefinitionFormBridge = ({
  noPadding,
  onGetForm,
  onGetLayout
}: {
  noPadding?: boolean
  onGetForm: (form: formInstanceType) => void
  onGetLayout: (fn: () => Layout | undefined) => void
}): React.JSX.Element => {
  const { structure, setCurrentFieldDefinitionId, setCurrentFieldDefinitionIdPath, currentFieldDefinitionId, getLayout } = useLayout()
  const [form] = Form.useForm()

  // Expose getLayout and the form upward. Both callbacks are listed: the dialog memoises them
  // with an empty dependency list, so re-running on them costs nothing today, and a caller that
  // later passes an unstable callback re-publishes the refs instead of leaving the dialog holding
  // the previous render's pair.
  useEffect(() => {
    onGetLayout(getLayout)
    onGetForm(form)
  }, [getLayout, form, onGetLayout, onGetForm])

  // Auto-select the single root field once structure is ready.
  // Also set currentFieldDefinitionIdPath so layout-form.tsx never receives null.
  useEffect(() => {
    if (structure !== undefined && currentFieldDefinitionId === null) {
      setCurrentFieldDefinitionId(structure.id)
      setCurrentFieldDefinitionIdPath([structure.id])
    }
  }, [structure, currentFieldDefinitionId, setCurrentFieldDefinitionId, setCurrentFieldDefinitionIdPath])

  return (
    <LayoutForm
      form={ form }
      noPadding={ noPadding }
    />
  )
}

/**
 * Stub hooks required by SettingsProvider but not used in our isolated modal context.
 * They must satisfy the AnyQueryHook / AnyMutationHook signatures.
 */
const useStubQuery: any = () => ({
  data: undefined,
  isLoading: false,
  isFetching: false,
  refetch: () => undefined
})

const useStubMutation: any = () => [() => undefined, { isLoading: false }]

/**
 * Stable (module-level) empty form fields component so SettingsProvider's
 * useMemo deps never see a new reference and trigger cascading re-renders.
 */
const NoFormFields = (): null => null

export const KeyDefinitionModal = ({
  open,
  keyDetail,
  onClose,
  onSaved,
  engineCapabilities,
  reloadKey
}: IKeyDefinitionModalProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [updateKey, { isLoading: isSaving }] = useClassificationStoreConfigurationKeyUpdateMutation()
  // The label write outlives the key update it follows, and it is the last thing the round does:
  // its in-flight state is read alongside the key update's, or the dialog reads as idle while it
  // is still writing.
  const [updateOptionLabels, { isLoading: isSavingLabels }] = useClassificationStoreOptionLabelUpdateMutation()
  const modal = useFormModal()
  const fieldDefinitionRegistry = useInjection<DynamicTypeFieldDefinitionRegistry>(
    serviceIds['DynamicTypes/FieldDefinitionRegistry']
  )

  // The key the dialog has re-read and may seed from. The row it is handed comes out of the
  // collection cache, which no key write invalidates and which a write made outside this tab never
  // reaches at all, so the stored key is asked for before anything below reads it.
  const [seededKeyId, setSeededKeyId] = useState<number | undefined>(undefined)

  // One re-read per opening rather than per render: the dialog is handed a fresh row object on
  // every cache patch, and the key it is editing is the only thing that has to settle it.
  useEffect(() => {
    const id = keyDetail?.id
    let abandoned = false

    if (!open || id === undefined) {
      setSeededKeyId(undefined)
    } else if (reloadKey === undefined) {
      setSeededKeyId(id)
    } else {
      void reloadKey().then((reloaded) => {
        if (abandoned) return
        // A failed read leaves the cache holding the very row the re-read was there to replace, so
        // the dialog closes rather than opening on it; the reader reports the failure itself.
        if (reloaded) setSeededKeyId(id)
        else onClose()
      })
    }

    return () => { abandoned = true }
  }, [open, keyDetail?.id])

  /** Whether the stored key is still on its way, so nothing may be seeded from the cached row. */
  const isReloading = open && keyDetail !== undefined && seededKeyId !== keyDetail.id

  // The stored state the control was last seeded from, held rather than read live: the key detail
  // comes from the collection cache, which a refresh of the same key can move while the dialog is
  // open. Comparing against the live flag then reported an untouched control as changed.
  const [baselineLocalization, setBaselineLocalization] = useState<KeyLocalization>(
    () => localizationOf(keyDetail?.localized)
  )
  const [localization, setLocalization] = useState<KeyLocalization>(baselineLocalization)
  const [refusals, setRefusals] = useState<MultiValueRefusal[]>([])
  // The stored definition the form was seeded from, held for the same reason as the localization
  // above: the narrowing warning states what this edit takes away from what the dialog opened on,
  // and a refresh of the same key moves the cached definition while the dialog stays open.
  const [baselineDefinition, setBaselineDefinition] = useState<ClassificationStoreKeyDefinition | null>(
    () => keyDetail?.definition ?? null
  )

  // the option labels keep their own dialog; this is only a way in. Declared above the seeding
  // effect, which closes it when the dialog is handed a different key.
  const [optionLabelsOpen, setOptionLabelsOpen] = useState<boolean>(false)

  // What the label editor last applied, held until the key itself is saved. The endpoint refuses
  // a label for an option value the STORED key does not declare, and the editor is opened over
  // the draft option list - so these can only be sent once the key save has published the values.
  const [pendingOptionLabels, setPendingOptionLabels] = useState<ClassificationStoreOptionLabelWrite[]>([])

  // Seeded per key, not per mount: the dialog stays mounted between keys, so a key opened after
  // another one would otherwise show the state of the previous one. The baseline is seeded with
  // it, so both only move when the dialog is handed a different key.
  //
  // Keyed off the re-read and not off the key's id, so these seed from the stored row the dialog
  // opens on rather than from the cached one it was handed a moment earlier.
  useEffect(() => {
    const seeded = localizationOf(keyDetail?.localized)

    setBaselineLocalization(seeded)
    setLocalization(seeded)
    setBaselineDefinition(keyDetail?.definition ?? null)
    setRefusals([])
    // the option labels belong to the key that was open; a new one does not inherit its dialog
    setOptionLabelsOpen(false)
    setPendingOptionLabels([])
  }, [seededKeyId])

  // Refs to the getLayout function and the form — updated by KeyDefinitionFormBridge
  // The options the form held when the editor was opened. Read there and not from the key, because
  // the key carries the SERVER's resolved list and the dialog is where that list is being rewritten.
  const [optionLabelsVocabulary, setOptionLabelsVocabulary] = useState<DraftSelectOption[]>([])
  const getLayoutRef = useRef<(() => Layout | undefined) | null>(null)
  const formRef = useRef<formInstanceType | null>(null)

  const handleGetLayout = useCallback((fn: () => Layout | undefined): void => {
    getLayoutRef.current = fn
  }, [])

  const handleGetForm = useCallback((form: formInstanceType): void => {
    formRef.current = form
  }, [])

  // Filled only for a key that carries an option vocabulary at all; the shared panel renders
  // nothing where the slot stands empty, and refuses it outside the classification store anyway.
  const offersOptionLabels = holdsOptions(keyDetail?.type)

  const renderOptionsAction = useCallback((): React.ReactNode => {
    if (!offersOptionLabels) return null

    return (
      <LocalizeOptionsAction
        onOpen={ (options) => {
          setOptionLabelsVocabulary(options)
          setOptionLabelsOpen(true)
        } }
      />
    )
  }, [offersOptionLabels])

  // The form reaches the layout provider through a 300 ms debounce, so a save pressed inside
  // that window would send the values that predate the last change. The live form is read here.
  const readDefinition = (): ClassificationStoreKeyDefinition | null => {
    const layout = getLayoutRef.current?.()

    if (layout === undefined || formRef.current === null) {
      return null
    }

    const definition: ClassificationStoreKeyDefinition = { ...layout, ...formRef.current.getFieldsValue(true) }

    return keyDetail?.type === MULTI_VALUE ? withDelegateMember(definition) : definition
  }

  const saveKey = async (): Promise<void> => {
    if (keyDetail === undefined || getLayoutRef.current === null || formRef.current === null) return
    const definition = readDefinition()

    // This dialog owns the definition and the key's localization, and nothing else on the key, so
    // the payload names nothing else. The configured title, the description and the type are left
    // out rather than echoed back from the key the dialog was opened with: an absent title or
    // description keeps the stored one and a null type does the same, where echoing them reverts a
    // grid cell edit made while the dialog was open. The title inside the definition blob is a
    // different value.
    const update: ClassificationStoreConfigurationKeyUpdate = {
      name: keyDetail.name,
      type: null,
      definition,
      // Sent only when the control moved: an absent member leaves the stored flag alone, a null clears it.
      ...(localization !== baselineLocalization ? { localized: localizedValueOf(localization) } : {})
    }

    const response = await updateKey({
      id: keyDetail.id,
      classificationStoreConfigurationKeyUpdate: update
    })

    if ('error' in response) {
      trackError(new ApiError(response.error!))
      return
    }

    // Only now, and only in this order: the server checks every submitted option value against
    // the key's stored option list, so a label for a value this very save introduced is refused
    // until that save has landed.
    if (pendingOptionLabels.length > 0) {
      // Reconciled against the definition this save just published, not against the one the editor
      // was opened over: a label for an option removed or renamed since is not the server's to
      // refuse, it is this dialog's to drop.
      const sendable = sendableOptionLabels(pendingOptionLabels, definition)

      if (sendable.length > 0) {
        const labels = await updateOptionLabels({
          keyId: keyDetail.id,
          classificationStoreOptionLabelsUpdate: { optionLabels: sendable }
        })

        if ('error' in labels) {
          trackError(new ApiError(labels.error!))
          // The key is saved, the labels are not: they stay pending so the next save sends them
          // again, and the dialog stays open rather than reporting a round that half failed.
          return
        }
      }

      // Only the set this round answered for. The editor replaces the whole set on each apply, so
      // a state that no longer holds the very array sent is a newer round's work, and clearing it
      // would drop labels that were never written.
      setPendingOptionLabels((current) => (current === pendingOptionLabels ? [] : current))
    }

    onSaved()
  }

  const handleSave = (): void => {
    if (keyDetail === undefined || getLayoutRef.current === null) return
    // The callback refs survive the body being unmounted, so a save pressed while the key is still
    // being re-read would otherwise send the layout of the row the dialog opened on before it.
    if (isReloading) return
    // One save at a time: a second one recomputes the stored state from the patch the first wrote.
    // The label write is part of the round, so a save pressed while it is still on its way is one
    // too: it would send the key again and race the pending set the first round is clearing.
    if (isSaving || isSavingLabels) return

    // A multiValue key without its delegate, or with a variant list core would misread, is not sent at all.
    const definition = keyDetail.type === MULTI_VALUE ? readDefinition() : null
    const found = keyDetail.type === MULTI_VALUE ? getMultiValueRefusals(definition) : []

    setRefusals(found)
    if (found.length > 0) return

    const warnings: string[] = []

    if (putsOtherLanguagesAtRisk(baselineLocalization, localization)) {
      warnings.push(t('classification-store.key-localization-confirm'))
    }

    if (keyDetail.type === MULTI_VALUE && narrowsDeclaration(baselineDefinition, definition)) {
      warnings.push(t('classification-store.multi-value.narrowing-confirm'))
    }

    // Warned about on the same baseline the payload is decided on: an untouched control is not a
    // transition, whatever the cached flag has moved to meanwhile.
    if (warnings.length === 0) {
      void saveKey()
      return
    }

    modal.confirm({
      content: (
        <>{warnings.map((warning) => <span key={ warning }>{warning}</span>)}</>
      ),
      okText: t('yes'),
      cancelText: t('no'),
      // Awaited, so the warning stays up until the save has answered and cannot close over it.
      onOk: async () => { await saveKey() }
    })
  }

  /** Stable callback — renders the context-aware component, no captured state. */
  const renderLocalizationSection = useCallback((): React.ReactNode => (
    <KeyLocalizationSection />
  ), [])

  /**
   * Build a Layout-compatible object from the key's stored definition.
   * The definition blob is the raw JSON from the backend — we merge in the
   * key's `type` field as `fieldtype` so the registry can look up the correct type.
   */
  const buildLayout = (): Layout | undefined => {
    if (keyDetail === undefined) return undefined

    const base: Record<string, unknown> = {
      name: keyDetail.name,
      title: keyDetail.name,
      dataType: 'data',
      fieldType: keyDetail.type,
      fieldtype: keyDetail.type,
      type: null,
      layout: null,
      region: null,
      width: 0,
      height: 0,
      collapsible: false,
      collapsed: false,
      bodyStyle: null,
      locked: false,
      children: [],
      icon: null,
      labelAlign: 'left',
      labelWidth: 100,
      border: false
    }

    const defaultData = fieldDefinitionRegistry.hasDynamicType(keyDetail.type)
      ? fieldDefinitionRegistry.getDynamicType(keyDetail.type).getDefaultData({
          area: AREA,
          path: [],
          fieldDefinitions: {}
        })
      : {}

    // Merge stored definition over the defaults (stored values take priority),
    // then restore fieldType/fieldtype from keyDetail.type so the correct field
    // type is always used — even during the optimistic update window when the
    // definition blob may still reference the previous type.
    return {
      ...base,
      ...defaultData,
      ...(keyDetail.definition ?? {}),
      // Only an explicit false excludes a key, so a definition stored without the flag — or with
      // an explicit null — opens with the control on rather than reporting the key as excluded.
      indexed: keyDetail.definition?.indexed !== false,
      // The same shape for a multiValue key: absent or null permits the default variant, only an explicit false declines it.
      ...(keyDetail.type === MULTI_VALUE ? { unqualifiedValue: keyDetail.definition?.unqualifiedValue !== false } : {}),
      fieldType: keyDetail.type,
      fieldtype: keyDetail.type
    } as unknown as Layout
  }

  const layout = buildLayout()

  const areaExtraContext = useMemo(() => ({
    renderAfterTooltip: renderLocalizationSection
  }), [renderLocalizationSection])

  const localizationContextValue = useMemo(() => ({
    localization,
    setLocalization
  }), [localization])

  return (
    <Modal
      confirmLoading={ isSaving || isSavingLabels || isReloading }
      destroyOnClose
      okText={ t('save') }
      onCancel={ onClose }
      onOk={ handleSave }
      open={ open }
      styles={ {
        body: { maxHeight: '65vh', overflowY: 'auto' },
        content: { position: 'relative' }
      } }
      title={ keyDetail !== undefined ? t('classification-store.edit-key-definition', { keyName: keyDetail.name }) : '' }
      width={ 900 }
    >
      {/* Unique ID positioned in the header row, left of the close button */}
      {keyDetail?.identifier != null && (
        <Flex
          align="center"
          gap="mini"
          style={ {
            position: 'absolute',
            top: 0,
            right: 56,
            height: 56,
            fontWeight: 400,
            zIndex: 1
          } }
        >
          <Text
            strong
            style={ { fontSize: 12 } }
            type="secondary"
          >{t('classification-store.columns.matching-id')}</Text>
          <Text
            style={ { fontSize: 12 } }
            type="secondary"
          >{keyDetail.identifier}</Text>
        </Flex>
      )}

      {isReloading && <Spin />}

      {keyDetail !== undefined && !isReloading && (
        <KeyLocalizationContext.Provider value={ localizationContextValue }>
          {refusals.length > 0 && (
            <Alert
              message={ refusals.map((refusal) => <div key={ refusal.id + (refusal.params?.name ?? '') }>{t(refusal.id, refusal.params ?? {})}</div>) }
              type='error'
            />
          )}

          <MultiValueEngineContext.Provider value={ engineCapabilities }>
            <AreaProvider
              area={ AREA }
              extraContext={ areaExtraContext }
            >
              <SettingsProvider
                GeneralSettingsFormFields={ NoFormFields }
                useDetailGeneralSettingsQuery={ useStubQuery }
                useDetailUpdateMutation={ useStubMutation }
                useItemsQuery={ useStubQuery }
              >
                <ConfiguredOptionsActionProvider render={ renderOptionsAction }>
                  <LayoutProvider
                    key={ keyDetail.type ?? 'unknown' }
                    layout={ layout }
                  >
                    <KeyDefinitionFormBridge
                      noPadding
                      onGetForm={ handleGetForm }
                      onGetLayout={ handleGetLayout }
                    />
                  </LayoutProvider>
                </ConfiguredOptionsActionProvider>
              </SettingsProvider>
            </AreaProvider>
          </MultiValueEngineContext.Provider>
        </KeyLocalizationContext.Provider>
      )}
      {keyDetail !== undefined && holdsOptions(keyDetail.type) && (
        <OptionLabelsModal
          keyId={ keyDetail.id }
          keyName={ keyDetail.name }
          // One editing round edits the whole label set of the key, so the latest one replaces
          // whatever an earlier one left pending rather than adding to it.
          onApply={ setPendingOptionLabels }
          onCancel={ () => { setOptionLabelsOpen(false) } }
          open={ optionLabelsOpen }
          // The form's vocabulary, carrying each value's reported label state across from the
          // server where that value still exists. An unresolved server list says nothing about a
          // list the form is holding, so no reason is passed on.
          options={ draftVocabulary(optionLabelsVocabulary, keyDetail.options) }
          // Handed back so a reopening shows what this round already applied, rather than the
          // stored labels the server still answers with.
          pending={ pendingOptionLabels }
          unavailableReason={ undefined }
        />
      )}
    </Modal>
  )
}
