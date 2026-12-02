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
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Select } from '@Pimcore/components/select/select'
import { useLanguageLookup } from '@Pimcore/modules/translations/hooks/use-language-lookup'

interface ILanguageColumnsProps {
  /** Every language a column may be shown for: what the store holds, plus what the installation enabled. */
  available: string[]
  /** What the view is narrowed to; empty means every available language has a column. */
  shown: string[]
  /** The languages that actually have a column, which is what a new one is told apart from. */
  withColumns: string[]
  onChange: (languages: string[]) => void
  onAdd: (language: string) => void
  loading?: boolean
}

/** Matches an option by its display name as well as by its locale, so "German" and "de" both find `de`. */
const matchesOption = (input: string, option?: { label?: unknown, value?: unknown }): boolean => {
  const needle = input.toLowerCase()
  const label = String(option?.label ?? '').toLowerCase()
  const value = String(option?.value ?? '').toLowerCase()

  return label.includes(needle) || value.includes(needle)
}

/**
 * Which languages have a column, and how a new one is started.
 *
 * Both controls read the installation's supported locales - the same list the Translations screen
 * names its columns from - so a language is picked here rather than typed: a locale the store has
 * never held is still addable, but only one the installation would recognise.
 */
export const LanguageColumns = ({
  available,
  shown,
  withColumns,
  onChange,
  onAdd,
  loading = false
}: ILanguageColumnsProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { lookupMap, getDisplayName, isLoading: lookupLoading } = useLanguageLookup()
  const [draft, setDraft] = useState<string | undefined>()

  const shownOptions = useMemo(
    () => available.map((language) => ({ value: language, label: getDisplayName(language) })),
    [available, lookupMap]
  )

  // a language that already has a column is not offered again
  const addableOptions = useMemo(
    () => Object.entries(lookupMap)
      .filter(([locale]) => !withColumns.includes(locale))
      .map(([locale, displayName]) => ({ value: locale, label: displayName })),
    [lookupMap, withColumns]
  )

  const add = (): void => {
    if (draft === undefined || draft === '' || withColumns.includes(draft)) return

    onAdd(draft)
    setDraft(undefined)
  }

  return (
    <Flex
      align="center"
      gap="extra-small"
    >
      <Select
        allowClear
        aria-label={ t('translations.show-hide-locale') }
        dropdownStyle={ { minWidth: 250 } }
        filterOption={ matchesOption }
        loading={ loading || lookupLoading }
        maxTagCount="responsive"
        mode="multiple"
        onChange={ onChange }
        options={ shownOptions }
        placeholder={ t('translations.show-hide-locale') }
        showSearch
        style={ { minWidth: 220 } }
        value={ shown }
      />
      <Select
        allowClear
        aria-label={ t('classification-store.labels.language-to-add') }
        dropdownStyle={ { minWidth: 250 } }
        filterOption={ matchesOption }
        loading={ lookupLoading }
        onChange={ (value: string | undefined) => { setDraft(value) } }
        options={ addableOptions }
        placeholder={ t('classification-store.labels.language-to-add') }
        showSearch
        style={ { minWidth: 180 } }
        value={ draft }
      />
      <IconButton
        aria-label={ t('classification-store.labels.add-language') }
        disabled={ draft === undefined || draft === '' }
        icon={ { value: 'new' } }
        onClick={ add }
        tooltip={ { title: t('classification-store.labels.add-language') } }
      />
    </Flex>
  )
}
