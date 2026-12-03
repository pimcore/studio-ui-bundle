/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Skeleton } from 'antd'
import { useTranslation } from 'react-i18next'
import { Alert } from '@Pimcore/components/alert/alert'
import { Flex } from '@Pimcore/components/flex/flex'
import { Modal } from '@Pimcore/components/modal/modal'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { useMessage } from '@Pimcore/components/message/useMessage'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { OptionLabelList } from './option-label-list'
import {
  type ClassificationStoreKeyOptionLabels,
  type ClassificationStoreOptionLabelDetail,
  hasOptionLabelChanges,
  type OptionLabelDraft,
  optionLabelWrites,
  reportsNoLabelState,
  storedLanguages,
  toOptionLabelDraft,
  useClassificationStoreOptionLabelCollectionQuery,
  useClassificationStoreOptionLabelUpdateMutation
} from './option-labels'

const DISCARD_KEY = 'classification-store-option-labels-discard'
const NONE = 'classification-store.option-labels.none'

interface IOptionLabelsModalProps {
  open: boolean
  /** Absent while the editor is closing, which is when the row behind it is already gone. */
  keyId: number | undefined
  keyName: string
  /** The key's resolved vocabulary, exactly as the listing published it. */
  options: SelectOption[] | null | undefined
  /** Why the vocabulary is null, where the server said so. */
  unavailableReason: string | null | undefined
  onCancel: () => void
}

/**
 * The per-key option-label editor: one label per option per language, saved in one request.
 *
 * It still opens on the three states the read-only panel showed - *Translated*, *Falling back*,
 * *Not reported* - which describe the label language the listing resolved in, and it edits the
 * stored rows underneath them.
 *
 * Authoring is offered only where the server says the key's option list is its own authored data.
 * A provider-backed list and a locale-backed one such as `country` belong to whoever fills them,
 * and the dialog stays read-only for those.
 */
export const OptionLabelsModal = ({
  open,
  keyId,
  keyName,
  options,
  unavailableReason,
  onCancel
}: IOptionLabelsModalProps): React.JSX.Element => {
  const { t } = useTranslation()
  const messageApi = useMessage()
  const formModal = useFormModal()

  // `currentData`, never `data`: pointed at another key, `data` still holds the PREVIOUS key's
  // answer while the new one is read, and the seeding below would open this dialog on it - then
  // save it under the new key's id.
  const { currentData: data, isFetching, isError } = useClassificationStoreOptionLabelCollectionQuery(
    { keyId: keyId ?? 0 },
    { skip: !open || keyId === undefined }
  )
  const [updateOptionLabels] = useClassificationStoreOptionLabelUpdateMutation()

  const [draft, setDraft] = useState<OptionLabelDraft>({})
  const [languages, setLanguages] = useState<string[]>([])
  const [language, setLanguage] = useState('')
  const [saving, setSaving] = useState(false)
  const session = useRef(0)

  const loaded: ClassificationStoreOptionLabelDetail[] = data?.optionLabels ?? []
  const editable = data?.authorsOwnOptions === true

  // The draft seeds itself from the answer, so it is re-seeded whenever the dialog is opened or
  // pointed at another key - which is exactly when a new answer arrives under a new key id.
  // Keyed on the answer itself rather than on an effect's dependency list, so that a dependency
  // answering with a fresh object cannot make the seeding run on every render.
  const [seeded, setSeeded] = useState<ClassificationStoreKeyOptionLabels | undefined>(undefined)
  if (open && data !== undefined && data !== seeded) {
    const stored = storedLanguages(data.optionLabels)

    setSeeded(data)
    setDraft(toOptionLabelDraft(data.optionLabels))
    setLanguages(stored)
    // A key that stores nothing yet opens on no language; the list names the one to start in,
    // because the installation's languages are read where the list is, not here.
    setLanguage(stored[0] ?? '')
  }

  useEffect(() => {
    if (open) return

    setSaving(false)
    // The next opening seeds again, even where the cache answers with the very same object.
    setSeeded(undefined)
    // Whatever save is still in flight belongs to the editor that has just gone.
    session.current += 1
  }, [open])

  const handleLanguagesChange = useCallback((next: string[], selected: string): void => {
    setLanguages(next)
    setLanguage(selected)
  }, [])

  const handleOk = async (): Promise<void> => {
    if (saving || keyId === undefined) return

    const startedIn = session.current
    setSaving(true)

    const response = await updateOptionLabels({
      keyId,
      classificationStoreOptionLabelsUpdate: { optionLabels: optionLabelWrites(draft, loaded) }
    })

    if ('error' in response) {
      trackError(new ApiError(response.error!))
      if (session.current === startedIn) setSaving(false)

      return
    }

    // The editor this save was made in was closed meanwhile; what is open now is not its own.
    if (session.current !== startedIn) return

    setSaving(false)
    messageApi.success(t('classification-store.option-labels.saved'))
    onCancel()
  }

  const handleCancel = (): void => {
    // A save already dispatched cannot be taken back, so the editor stays until it has answered.
    if (saving) return

    if (!hasOptionLabelChanges(draft, loaded)) {
      onCancel()

      return
    }

    formModal.confirm({
      title: t('unsaved-changes.title'),
      content: t('unsaved-changes.close-message'),
      okText: t('discard-changes'),
      dontAskAgainKey: DISCARD_KEY,
      onOk: onCancel
    })
  }

  const renderBody = (): React.JSX.Element => {
    if (isError) {
      return (
        <Alert
          message={ t('classification-store.option-labels.load-failed') }
          showIcon
          type="error"
        />
      )
    }

    if (data === undefined) return <Skeleton active />

    if (options === null || options === undefined) {
      return (
        <Alert
          message={ unavailableReason !== null && unavailableReason !== undefined
            ? t('classification-store.option-labels.unavailable', { reason: unavailableReason })
            : t(NONE) }
          showIcon
          type="warning"
        />
      )
    }

    if (options.length === 0) return <NoContent text={ t(NONE) } />

    return (
      <OptionLabelList
        draft={ draft }
        editable={ editable }
        language={ language }
        languages={ languages }
        onDraftChange={ setDraft }
        onLanguagesChange={ handleLanguagesChange }
        options={ options }
      />
    )
  }

  const hasVocabulary = options !== null && options !== undefined && options.length > 0
  const savable = editable && data !== undefined && !isError && hasVocabulary

  return (
    <Modal
      cancelButtonProps={ { disabled: saving } }
      confirmLoading={ saving }
      destroyOnClose
      footer={ savable ? undefined : null }
      keyboard={ !saving }
      limitContentHeight
      maskClosable={ !saving }
      okText={ t('save') }
      onCancel={ handleCancel }
      onOk={ () => { void handleOk() } }
      open={ open }
      size="L"
      title={ t('classification-store.option-labels.title', { name: keyName }) }
    >
      <Flex
        gap="small"
        vertical
      >
        <Alert
          message={ editable
            ? t('classification-store.option-labels.hint')
            : t('classification-store.option-labels.not-authored-hint') }
          showIcon
          type="info"
        />
        { isFetching && data !== undefined && (
          <Alert
            message={ t('classification-store.option-labels.reloading') }
            showIcon
            type="info"
          />
        ) }
        { Array.isArray(options) && reportsNoLabelState(options) && (
          <Alert
            message={ t('classification-store.option-labels.state-not-reported') }
            showIcon
            type="warning"
          />
        ) }
        { renderBody() }
      </Flex>
    </Modal>
  )
}
