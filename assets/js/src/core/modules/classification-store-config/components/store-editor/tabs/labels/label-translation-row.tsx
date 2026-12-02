/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useState } from 'react'
import { Skeleton, theme } from 'antd'
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Input } from '@Pimcore/components/input/input'
import { Tag } from '@Pimcore/components/tag/tag'
import { Text } from '@Pimcore/components/text/text'
import { useMessage } from '@Pimcore/components/message/useMessage'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import {
  type ClassificationStoreLabelDetail,
  useClassificationStoreLabelCollectionQuery,
  useClassificationStoreLabelUpdateMutation
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { type LabelEntityType } from '../shared/labels'

export interface LabelTranslationEntity {
  id: number
  name: string
}

interface ILabelTranslationRowProps {
  entityType: LabelEntityType
  entity: LabelTranslationEntity
  sourceLanguage: string
  targetLanguage: string
  /** Shared by the header and every row so the three columns line up. */
  gridStyle: React.CSSProperties
}

interface ITargetFieldsProps {
  stored: ClassificationStoreLabelDetail | undefined
  targetLanguage: string
  onSave: (title: string, description: string) => Promise<void>
}

const labelOf = (
  labels: ClassificationStoreLabelDetail[],
  language: string
): ClassificationStoreLabelDetail | undefined => labels.find((label) => label.language === language)

/** Mounted only once the row's labels are in, so the fields seed from what is stored. */
const TargetFields = ({ stored, targetLanguage, onSave }: ITargetFieldsProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [title, setTitle] = useState(stored?.title ?? '')
  const [description, setDescription] = useState(stored?.description ?? '')
  const [saving, setSaving] = useState(false)

  const dirty = title !== (stored?.title ?? '') || description !== (stored?.description ?? '')
  // Both texts empty is the delete gesture here too: the save drops the target language.
  const clears = stored !== undefined && title.trim() === '' && description.trim() === ''

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    await onSave(title, description)
    setSaving(false)
  }

  return (
    <Flex
      gap="mini"
      vertical
    >
      <Flex gap="small">
        <Input
          aria-label={ `${t('classification-store.label-title')} ${targetLanguage}` }
          onChange={ (event) => { setTitle(event.target.value) } }
          value={ title }
        />
        <IconButton
          aria-label={ t('classification-store.labels.aria.save-row', { language: targetLanguage }) }
          disabled={ !dirty }
          icon={ { value: 'save' } }
          loading={ saving }
          onClick={ () => { void handleSave() } }
          tooltip={ { title: t('save') } }
        />
      </Flex>
      <Input
        aria-label={ `${t('classification-store.label-description')} ${targetLanguage}` }
        onChange={ (event) => { setDescription(event.target.value) } }
        value={ description }
      />
      { clears && <Tag color="warning">{t('classification-store.label-will-be-removed')}</Tag> }
    </Flex>
  )
}

/**
 * One entity across two languages: the source read-only beside the target.
 *
 * The save names the target language only, which is all the PUT writes - the source language and
 * every other one the entity stores are left exactly as they are.
 */
export const LabelTranslationRow = ({
  entityType,
  entity,
  sourceLanguage,
  targetLanguage,
  gridStyle
}: ILabelTranslationRowProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const messageApi = useMessage()
  const { data, isError } = useClassificationStoreLabelCollectionQuery({ entityType, entityId: entity.id })
  const [updateLabels] = useClassificationStoreLabelUpdateMutation()

  const labels = data?.labels ?? []
  const source = labelOf(labels, sourceLanguage)
  const target = labelOf(labels, targetLanguage)

  const handleSave = async (title: string, description: string): Promise<void> => {
    const response = await updateLabels({
      entityType,
      entityId: entity.id,
      classificationStoreLabelsUpdate: {
        labels: [{ language: targetLanguage, title: title.trim(), description: description.trim() }]
      }
    })

    if ('error' in response) {
      trackError(new ApiError(response.error!))

      return
    }

    messageApi.success(t('classification-store.labels-saved'))
  }

  const renderSource = (): React.JSX.Element => (
    <Flex
      gap="mini"
      vertical
    >
      <Text>{source?.title ?? ''}</Text>
      <Text type="secondary">{source?.description ?? ''}</Text>
      { source === undefined && (
        <Text type="secondary">{t('classification-store.labels.source-missing')}</Text>
      ) }
    </Flex>
  )

  const renderTarget = (): React.JSX.Element => {
    if (isError) return <Text type="danger">{t('classification-store.labels-load-failed')}</Text>
    if (data === undefined) return <Skeleton active />

    return (
      <TargetFields
        key={ targetLanguage }
        onSave={ handleSave }
        stored={ target }
        targetLanguage={ targetLanguage }
      />
    )
  }

  return (
    <div
      data-label-entity-row
      style={ { ...gridStyle, marginBottom: token.marginSM } }
    >
      <Text strong>{entity.name}</Text>
      { renderSource() }
      { renderTarget() }
    </div>
  )
}
