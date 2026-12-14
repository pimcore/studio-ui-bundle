/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useCallback, useEffect, useState } from 'react'
import { Skeleton } from 'antd'
import { useTranslation } from 'react-i18next'
import { Alert } from '@Pimcore/components/alert/alert'
import { Flex } from '@Pimcore/components/flex/flex'
import { Modal } from '@Pimcore/components/modal/modal'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { OptionLabelList } from './option-label-list'
import {
  type ClassificationStoreKeyOptionLabels,
  type ClassificationStoreOptionLabelDetail,
  type ClassificationStoreOptionLabelWrite,
  hasOptionLabelChanges,
  type OptionLabelDraft,
  optionLabelWrites,
  reportsNoLabelState,
  storedLanguages,
  toOptionLabelDraft,
  useClassificationStoreOptionLabelCollectionQuery,
  withPendingWrites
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
  /** What this editing round has already applied and the key definition dialog has yet to save. */
  pending: ClassificationStoreOptionLabelWrite[]
  /** Takes the pending writes of this editing round; the key definition dialog saves them. */
  onApply: (pendingWrites: ClassificationStoreOptionLabelWrite[]) => void
  onCancel: () => void
}

/**
 * The per-key option-label editor: one label per option per language, applied to the pending edit.
 *
 * It is opened only from inside the key definition dialog and over that dialog's DRAFT option
 * list, so it writes nothing itself: the endpoint validates every option value against the key's
 * STORED option list and refuses a value the key does not declare yet. The writes are handed back
 * and sent by the dialog that owns the key, after the key save has put those values there.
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
  pending,
  onApply,
  onCancel
}: IOptionLabelsModalProps): React.JSX.Element => {
  const { t } = useTranslation()
  const formModal = useFormModal()

  // `currentData`, never `data`: pointed at another key, `data` still holds the PREVIOUS key's
  // answer while the new one is read, and the seeding below would open this dialog on it - then
  // save it under the new key's id.
  const { currentData: data, isFetching, isError } = useClassificationStoreOptionLabelCollectionQuery(
    { keyId: keyId ?? 0 },
    { skip: !open || keyId === undefined }
  )

  const [draft, setDraft] = useState<OptionLabelDraft>({})
  const [languages, setLanguages] = useState<string[]>([])
  const [language, setLanguage] = useState('')

  const loaded: ClassificationStoreOptionLabelDetail[] = data?.optionLabels ?? []
  const editable = data?.authorsOwnOptions === true

  // What the editor opens on, and what an edit is measured against: the stored rows carrying the
  // round's own applied writes. Reopened, it therefore shows them, and keeps them on the next
  // apply - while the writes handed over are still computed against the STORED rows, so a pending
  // removal is reproduced rather than silently dropped.
  const baseline = withPendingWrites(loaded, pending)

  // The draft seeds itself from the answer, so it is re-seeded whenever the dialog is opened or
  // pointed at another key - which is exactly when a new answer arrives under a new key id.
  // Keyed on the answer itself rather than on an effect's dependency list, so that a dependency
  // answering with a fresh object cannot make the seeding run on every render.
  const [seeded, setSeeded] = useState<ClassificationStoreKeyOptionLabels | undefined>(undefined)
  if (open && data !== undefined && data !== seeded) {
    // Languages too: one carried only by a pending write is offered, or its labels are rendered
    // nowhere and read as lost all over again.
    const stored = storedLanguages(baseline)

    setSeeded(data)
    setDraft(toOptionLabelDraft(baseline))
    setLanguages(stored)
    // A key that stores nothing yet opens on no language; the list names the one to start in,
    // because the installation's languages are read where the list is, not here.
    setLanguage(stored[0] ?? '')
  }

  useEffect(() => {
    if (open) return

    // The next opening seeds again, even where the cache answers with the very same object.
    setSeeded(undefined)
  }, [open])

  const handleLanguagesChange = useCallback((next: string[], selected: string): void => {
    setLanguages(next)
    setLanguage(selected)
  }, [])

  // Nothing is dispatched here, so there is no in-flight round to guard and no session to tell
  // apart: the writes are handed over and the editor is gone in the same tick.
  const handleOk = (): void => {
    if (keyId === undefined) return

    onApply(optionLabelWrites(draft, loaded))
    onCancel()
  }

  const handleCancel = (): void => {
    // Against the baseline, not the stored rows: what this round applied is what the editor was
    // opened on, so it is not an unsaved change to confirm away.
    if (!hasOptionLabelChanges(draft, baseline)) {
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
      destroyOnClose
      footer={ savable ? undefined : null }
      limitContentHeight
      // *Apply*, not *Save*: the labels reach the server with the key definition's own save.
      okText={ t('apply') }
      onCancel={ handleCancel }
      onOk={ handleOk }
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
