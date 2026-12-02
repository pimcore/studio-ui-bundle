/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Skeleton } from 'antd'
import { useTranslation } from 'react-i18next'
import { Alert } from '@Pimcore/components/alert/alert'
import { Flex } from '@Pimcore/components/flex/flex'
import { Modal } from '@Pimcore/components/modal/modal'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { useMessage } from '@Pimcore/components/message/useMessage'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import {
  type ClassificationStoreLabelDetail,
  type ClassificationStoreLabelWrite,
  useClassificationStoreLabelCollectionQuery,
  useClassificationStoreLabelUpdateMutation
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { LabelList } from './label-list'
import {
  buildLabelWrites,
  hasLabelChanges,
  labelRowErrors,
  type LabelEntityType,
  type LabelRow,
  toLabelRows
} from './labels'

const DISCARD_KEY = 'classification-store-labels-discard'

export interface ILabelsModalProps {
  open: boolean
  /** The store the entity belongs to; the language picker offers the languages it holds. */
  storeId: number
  entityType: LabelEntityType
  /** Absent while the editor is closing, which is when the row behind it is already gone. */
  entityId: number | undefined
  entityName: string
  onCancel: () => void
}

interface LabelsFormHandle {
  /** The writes to send, or undefined when a row is invalid and nothing may be sent. */
  collect: () => ClassificationStoreLabelWrite[] | undefined
}

interface ILabelsFormProps {
  loaded: ClassificationStoreLabelDetail[]
  storeId: number
  onDirtyChange: (dirty: boolean) => void
}

const LabelsForm = forwardRef<LabelsFormHandle, ILabelsFormProps>(({ loaded, storeId, onDirtyChange }, ref) => {
  const [rows, setRows] = useState<LabelRow[]>(() => toLabelRows(loaded))
  const [attempted, setAttempted] = useState(false)

  useEffect(() => { onDirtyChange(hasLabelChanges(rows, loaded)) }, [rows, loaded, onDirtyChange])

  useImperativeHandle(ref, () => ({
    collect: () => {
      setAttempted(true)

      return labelRowErrors(rows).some((error) => error !== undefined)
        ? undefined
        : buildLabelWrites(rows, loaded)
    }
  }), [rows, loaded])

  return (
    <LabelList
      attempted={ attempted }
      onChange={ setRows }
      rows={ rows }
      storeId={ storeId }
    />
  )
})

LabelsForm.displayName = 'LabelsForm'

/**
 * The per-entity label editor: one row per language, each with a title and a description.
 *
 * It reads and writes the label endpoints, which answer with the entity's whole set, so every
 * stored language is on screen and a save needs no follow-up read.
 */
export const LabelsModal = ({
  open,
  storeId,
  entityType,
  entityId,
  entityName,
  onCancel
}: ILabelsModalProps): React.JSX.Element => {
  const { t } = useTranslation()
  const messageApi = useMessage()
  const formModal = useFormModal()
  const formRef = useRef<LabelsFormHandle>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const session = useRef(0)

  const { data, isFetching, isError } = useClassificationStoreLabelCollectionQuery(
    { entityType, entityId: entityId ?? 0 },
    { skip: !open || entityId === undefined }
  )
  const [updateLabels] = useClassificationStoreLabelUpdateMutation()

  // The form seeds itself once, so its identity has to change whenever the editor is opened or
  // pointed at another entity; the same bookkeeping as in `pair-modal-shell`.
  const [openCount, setOpenCount] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOpenCount((count) => count + 1)
  }

  useEffect(() => {
    if (!open) {
      setDirty(false)
      setSaving(false)
      // Whatever save is still in flight belongs to the editor that has just gone.
      session.current += 1
    }
  }, [open])

  const handleOk = async (): Promise<void> => {
    if (saving || entityId === undefined) return

    const writes = formRef.current?.collect()
    if (writes === undefined) return

    const startedIn = session.current
    setSaving(true)

    const response = await updateLabels({
      entityType,
      entityId,
      classificationStoreLabelsUpdate: { labels: writes }
    })

    if ('error' in response) {
      trackError(new ApiError(response.error!))
      if (session.current === startedIn) setSaving(false)

      return
    }

    // The editor this save was made in was closed meanwhile; what is open now is not its own.
    if (session.current !== startedIn) return

    setSaving(false)
    messageApi.success(t('classification-store.labels-saved'))
    onCancel()
  }

  const handleCancel = (): void => {
    // A save already dispatched cannot be taken back, so the editor stays until it has answered.
    if (saving) return

    if (!dirty) {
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

  const handleDirtyChange = useCallback((next: boolean): void => { setDirty(next) }, [])

  const renderBody = (): React.JSX.Element => {
    if (isError) {
      return (
        <Alert
          message={ t('classification-store.labels-load-failed') }
          showIcon
          type="error"
        />
      )
    }

    if (data === undefined) return <Skeleton active />

    return (
      <LabelsForm
        key={ openCount }
        loaded={ data.labels }
        onDirtyChange={ handleDirtyChange }
        ref={ formRef }
        storeId={ storeId }
      />
    )
  }

  return (
    <Modal
      cancelButtonProps={ { disabled: saving } }
      confirmLoading={ saving }
      destroyOnClose
      keyboard={ !saving }
      limitContentHeight
      maskClosable={ !saving }
      okButtonProps={ { disabled: data === undefined || isError } }
      okText={ t('save') }
      onCancel={ handleCancel }
      onOk={ () => { void handleOk() } }
      open={ open }
      size="L"
      title={ t('classification-store.edit-labels', { name: entityName }) }
    >
      <Flex
        gap="small"
        vertical
      >
        <Alert
          message={ t('classification-store.labels-hint') }
          showIcon
          type="info"
        />
        { isFetching && data !== undefined && (
          <Alert
            message={ t('classification-store.labels-reloading') }
            showIcon
            type="info"
          />
        ) }
        { renderBody() }
      </Flex>
    </Modal>
  )
}
