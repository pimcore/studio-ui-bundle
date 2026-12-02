/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useId, useState } from 'react'
import { theme } from 'antd'
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { IconTextButton } from '@Pimcore/components/icon-text-button/icon-text-button'
import { Input } from '@Pimcore/components/input/input'
import { Segmented } from '@Pimcore/components/segmented/segmented'
import { Tag } from '@Pimcore/components/tag/tag'
import { Text } from '@Pimcore/components/text/text'
import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { useConfiguredLanguages } from '@Pimcore/modules/classification-store-config/hooks/use-configured-languages'
import {
  draftLabel,
  type OptionLabelDraft,
  optionLabelState,
  type OptionLabelState,
  withDraftLabel,
  withoutDraftLanguage
} from './option-labels'

const LABEL_IN_LANGUAGE = 'classification-store.option-labels.label-in-language'
const ADD_LANGUAGE = 'classification-store.option-labels.add-language'

const STATE_COLOR: Record<OptionLabelState, string> = {
  localized: 'success',
  fallback: 'default',
  unknown: 'warning'
}

interface IOptionLabelListProps {
  /** The key's resolved vocabulary, exactly as the listing published it. */
  options: SelectOption[]
  draft: OptionLabelDraft
  /** The languages on offer, and the one being edited; empty where every one was taken off. */
  languages: string[]
  language: string
  /** False for a provider-backed or locale-backed list, which stays read-only. */
  editable: boolean
  onDraftChange: (draft: OptionLabelDraft) => void
  onLanguagesChange: (languages: string[], language: string) => void
}

/**
 * One row per option - its value, the label it is shown under, the label in the language being
 * edited, and where that shown label came from - under a bar that picks the language.
 *
 * The language bar is the only way a language enters or leaves the editor. Taking one off drops
 * its labels from the draft, which the save then names as empty: removing a language and clearing
 * its fields are one gesture.
 */
export const OptionLabelList = ({
  options,
  draft,
  languages,
  language,
  editable,
  onDraftChange,
  onLanguagesChange
}: IOptionLabelListProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { languages: configuredLanguages, defaultLanguage } = useConfiguredLanguages()
  const languageListId = useId()
  const [addedLanguage, setAddedLanguage] = useState('')

  // What a key that stores no label yet opens on. It is decided here and not in the dialog around
  // this list, which stays mounted while it is closed and may not read the installation settings
  // from a store that has none - the same reason `label-list` reads them here.
  useEffect(() => {
    if (!editable || languages.length > 0) return

    const fallback = defaultLanguage ?? configuredLanguages[0] ?? 'en'
    onLanguagesChange([fallback], fallback)
  }, [editable, languages.length, defaultLanguage, configuredLanguages, onLanguagesChange])

  const rowGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: editable
      ? 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 140px'
      : 'minmax(0, 1fr) minmax(0, 1fr) 140px',
    columnGap: token.marginXS,
    alignItems: 'center'
  }

  const handleAddLanguage = (): void => {
    const added = addedLanguage.trim()
    if (added === '') return

    setAddedLanguage('')
    onLanguagesChange(languages.includes(added) ? languages : [...languages, added], added)
  }

  const handleRemoveLanguage = (): void => {
    const remaining = languages.filter((offered) => offered !== language)

    onDraftChange(withoutDraftLanguage(draft, language))
    onLanguagesChange(remaining, remaining[0] ?? '')
  }

  const renderLanguageBar = (): React.JSX.Element => (
    <Flex
      align="center"
      gap="small"
      wrap="wrap"
    >
      { languages.length > 0 && (
        <Segmented
          onChange={ (next) => { onLanguagesChange(languages, next) } }
          options={ languages }
          value={ language }
        />
      ) }
      { language !== '' && (
        <IconButton
          aria-label={ t('classification-store.option-labels.aria.remove-language', { language }) }
          icon={ { value: 'close' } }
          onClick={ handleRemoveLanguage }
          tooltip={ { title: t('classification-store.option-labels.remove-language-tooltip') } }
        />
      ) }
      { /* A datalist suggests the configured languages and still takes any other, because the
           endpoint stores a locale the installation has not enabled yet. */ }
      <datalist id={ languageListId }>
        { configuredLanguages.map((configured) => (
          <option
            key={ configured }
            value={ configured }
          />
        )) }
      </datalist>
      <Input
        aria-label={ t(ADD_LANGUAGE) }
        list={ languageListId }
        onChange={ (event) => { setAddedLanguage(event.target.value) } }
        onPressEnter={ handleAddLanguage }
        style={ { width: 160 } }
        value={ addedLanguage }
      />
      <IconTextButton
        disabled={ addedLanguage.trim() === '' }
        icon={ { value: 'new' } }
        onClick={ handleAddLanguage }
      >
        {t(ADD_LANGUAGE)}
      </IconTextButton>
    </Flex>
  )

  return (
    <Flex
      gap="small"
      vertical
    >
      { editable && renderLanguageBar() }

      <div style={ { ...rowGridStyle, paddingBottom: token.paddingXXS } }>
        <Text strong>{t('classification-store.option-labels.value')}</Text>
        <Text strong>{t('classification-store.option-labels.label')}</Text>
        { editable && <Text strong>{t(LABEL_IN_LANGUAGE, { language })}</Text> }
        <Text strong>{t('classification-store.option-labels.state')}</Text>
      </div>

      { options.map((option) => {
        const optionValue = String(option.value)
        const state = optionLabelState(option)

        return (
          <div
            data-option-label-row
            key={ optionValue }
            style={ { ...rowGridStyle, marginBottom: token.marginXXS } }
          >
            <Text>{optionValue}</Text>
            <Text>{option.key}</Text>
            { editable && (
              <Input
                aria-label={ `${t(LABEL_IN_LANGUAGE, { language })} ${optionValue}` }
                disabled={ language === '' }
                onChange={ (event) => {
                  onDraftChange(withDraftLabel(draft, optionValue, language, event.target.value))
                } }
                value={ draftLabel(draft, optionValue, language) }
              />
            ) }
            <Tag color={ STATE_COLOR[state] }>{t(`classification-store.option-labels.state-${state}`)}</Tag>
          </div>
        )
      }) }
    </Flex>
  )
}
