/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo } from 'react'
import { theme } from 'antd'
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { IconTextButton } from '@Pimcore/components/icon-text-button/icon-text-button'
import { Input } from '@Pimcore/components/input/input'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import { Select } from '@Pimcore/components/select/select'
import { Tag } from '@Pimcore/components/tag/tag'
import { Text } from '@Pimcore/components/text/text'
import { useConfiguredLanguages } from '@Pimcore/modules/classification-store-config/hooks/use-configured-languages'
import { useStoreLabelLanguages } from '../labels/use-store-label-languages'
import { isClearedRow, labelRowErrors, type LabelRow, type LabelRowError, writableLanguages } from './labels'

const LANGUAGE_LABEL = 'classification-store.label-language'
const TITLE_LABEL = 'classification-store.label-title'
const DESCRIPTION_LABEL = 'classification-store.label-description'

interface ILabelListProps {
  rows: LabelRow[]
  /** The store the entity belongs to; its languages are offered beside the configured ones. */
  storeId: number
  /** Whether a save has been tried; a missing language is only reported from then on. */
  attempted: boolean
  onChange: (rows: LabelRow[]) => void
}

/**
 * The language, title and description of every language the entity stores, plus added rows.
 *
 * The language is picked, never typed. This is the screen where a brand-new language is most
 * plausibly added by hand, and that is exactly what the configured languages are: an installation
 * resolves a label against the signed-in user's language, so a locale it has not enabled would be
 * stored and then never read by anything - a silent no-op this dialog cannot report. A locale from
 * outside both sets still arrives by import, and the store then holds it, so it is offered here.
 */
export const LabelList = ({ rows, storeId, attempted, onChange }: ILabelListProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  // Read here rather than in the editor around it, which stays mounted while it is closed.
  const { languages } = useConfiguredLanguages()
  const { languages: storedLanguages, isLoading: languagesLoading } = useStoreLabelLanguages(storeId)
  const errors = labelRowErrors(rows)

  // Every language already on screen stays pickable, whatever the two reads have answered so far.
  const offered = useMemo(
    () => writableLanguages(storedLanguages, languages, rows.map((row) => row.language)),
    [storedLanguages, languages, rows]
  )
  const languageOptions = useMemo(
    () => offered.map((language) => ({ label: language, value: language })),
    [offered]
  )

  // Header and every row share these columns: language, title, description, remove.
  const rowGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `minmax(0, 160px) minmax(0, 1fr) minmax(0, 1fr) ${token.controlHeight}px`,
    columnGap: token.marginXS,
    alignItems: 'start'
  }

  const patch = (index: number, change: Partial<LabelRow>): void => {
    onChange(rows.map((row, position) => position === index ? { ...row, ...change } : row))
  }

  const messageOf = (error: LabelRowError | undefined): string | undefined => {
    if (error === undefined) return undefined
    if (error === 'language-required' && !attempted) return undefined

    return error === 'language-required'
      ? t('form.validation.required')
      : t('classification-store.label-language-duplicate')
  }

  return (
    <Flex
      gap="small"
      vertical
    >
      <div style={ { ...rowGridStyle, paddingBottom: token.paddingXXS } }>
        <Text strong>{t(LANGUAGE_LABEL)}</Text>
        <Text strong>{t(TITLE_LABEL)}</Text>
        <Text strong>{t(DESCRIPTION_LABEL)}</Text>
        <span />
      </div>

      <div
        data-testid="label-scroll"
        style={ { maxHeight: 'max(120px, calc(60vh - 220px))', overflowY: 'auto' } }
      >
        { rows.length === 0 && <NoContent text={ t('classification-store.label-no-content') } /> }

        { rows.map((row, index) => {
          const message = messageOf(errors[index])
          const cleared = row.language.trim() !== '' && isClearedRow(row)

          return (
            <div
              data-label-row
              key={ index }
              style={ { ...rowGridStyle, marginBottom: token.marginXS } }
            >
              <Flex
                gap="mini"
                vertical
              >
                { /* What the store holds plus what the installation has enabled; no free entry. */ }
                <Select
                  aria-label={ `${t(LANGUAGE_LABEL)} ${index + 1}` }
                  loading={ languagesLoading }
                  onChange={ (value: string) => { patch(index, { language: value }) } }
                  options={ languageOptions }
                  placeholder={ t(LANGUAGE_LABEL) }
                  status={ message !== undefined ? 'error' : undefined }
                  value={ row.language === '' ? undefined : row.language }
                />
                { message !== undefined && <Text type="danger">{message}</Text> }
                { cleared && (
                  <Tag color="warning">{t('classification-store.label-will-be-removed')}</Tag>
                ) }
              </Flex>
              <Input
                aria-label={ `${t(TITLE_LABEL)} ${index + 1}` }
                onChange={ (event) => { patch(index, { title: event.target.value }) } }
                value={ row.title }
              />
              <Input
                aria-label={ `${t(DESCRIPTION_LABEL)} ${index + 1}` }
                onChange={ (event) => { patch(index, { description: event.target.value }) } }
                value={ row.description }
              />
              <IconButton
                aria-label={
                  row.language.trim() !== ''
                    ? t('classification-store.aria.remove-label', { name: row.language })
                    : t('classification-store.aria.remove-label-at', { position: index + 1 })
                }
                icon={ { value: 'close' } }
                onClick={ () => { onChange(rows.filter((_, position) => position !== index)) } }
                tooltip={ { title: t('classification-store.label-remove-tooltip') } }
              />
            </div>
          )
        }) }
      </div>

      <IconTextButton
        icon={ { value: 'new' } }
        onClick={ () => { onChange([...rows, { language: '', title: '', description: '' }]) } }
      >
        {t('classification-store.add-label')}
      </IconTextButton>
    </Flex>
  )
}
