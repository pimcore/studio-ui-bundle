/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { theme } from 'antd'
import { useTranslation } from 'react-i18next'
import { Alert } from '@Pimcore/components/alert/alert'
import { Flex } from '@Pimcore/components/flex/flex'
import { Modal } from '@Pimcore/components/modal/modal'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import { Tag } from '@Pimcore/components/tag/tag'
import { Text } from '@Pimcore/components/text/text'
import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { optionLabelState, type OptionLabelState, reportsNoLabelState } from './option-labels'

interface IOptionLabelsModalProps {
  open: boolean
  keyName: string
  /** The key's resolved vocabulary, exactly as the listing published it. */
  options: SelectOption[] | null | undefined
  /** Why the vocabulary is null, where the server said so. */
  unavailableReason: string | null | undefined
  onCancel: () => void
}

const STATE_COLOR: Record<OptionLabelState, string> = {
  localized: 'success',
  fallback: 'default',
  unknown: 'warning'
}

/**
 * Which of a key's option labels come from a stored translation and which fall back.
 *
 * Read-only: there is no endpoint that writes an option label, so this shows state and offers
 * no editing.
 */
export const OptionLabelsModal = ({
  open,
  keyName,
  options,
  unavailableReason,
  onCancel
}: IOptionLabelsModalProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()

  const rowGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 140px',
    columnGap: token.marginXS,
    alignItems: 'center'
  }

  const renderBody = (): React.JSX.Element => {
    if (options === null || options === undefined) {
      return (
        <Alert
          message={ unavailableReason !== null && unavailableReason !== undefined
            ? t('classification-store.option-labels.unavailable', { reason: unavailableReason })
            : t('classification-store.option-labels.none') }
          showIcon
          type="warning"
        />
      )
    }

    if (options.length === 0) return <NoContent text={ t('classification-store.option-labels.none') } />

    return (
      <>
        <div style={ { ...rowGridStyle, paddingBottom: token.paddingXXS } }>
          <Text strong>{t('classification-store.option-labels.value')}</Text>
          <Text strong>{t('classification-store.option-labels.label')}</Text>
          <Text strong>{t('classification-store.option-labels.state')}</Text>
        </div>
        { options.map((option) => {
          const state = optionLabelState(option)

          return (
            <div
              data-option-label-row
              key={ String(option.value) }
              style={ { ...rowGridStyle, marginBottom: token.marginXXS } }
            >
              <Text>{String(option.value)}</Text>
              <Text>{option.key}</Text>
              <Tag color={ STATE_COLOR[state] }>{t(`classification-store.option-labels.state-${state}`)}</Tag>
            </div>
          )
        }) }
      </>
    )
  }

  return (
    <Modal
      destroyOnClose
      footer={ null }
      limitContentHeight
      onCancel={ onCancel }
      open={ open }
      size="M"
      title={ t('classification-store.option-labels.title', { name: keyName }) }
    >
      <Flex
        gap="small"
        vertical
      >
        <Alert
          message={ t('classification-store.option-labels.read-only-hint') }
          showIcon
          type="info"
        />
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
