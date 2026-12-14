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
import { IconTextButton } from '@Pimcore/components/icon-text-button/icon-text-button'
import { Select } from '@Pimcore/components/select/select'
import { useLanguageLookup } from '@Pimcore/modules/translations/hooks/use-language-lookup'
import { addableLanguageOptions, matchesLanguageOption } from '../shared/language-options'

interface ILanguageColumnsProps {
  /** The languages that actually have a column, which is what a new one is told apart from. */
  withColumns: string[]
  onAdd: (language: string) => void
}

/**
 * Language picker + "New language column" button — always visible, single state.
 */
export const LanguageColumns = ({
  withColumns,
  onAdd
}: ILanguageColumnsProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { lookupMap, isLoading: lookupLoading } = useLanguageLookup()
  const [draft, setDraft] = useState<string | undefined>()

  // a language that already has a column is not offered again
  const addableOptions = useMemo(
    () => addableLanguageOptions(lookupMap, withColumns),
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
      gap="mini"
    >
      <Select
        allowClear
        aria-label={ t('classification-store.labels.language-to-add') }
        dropdownStyle={ { minWidth: 250 } }
        filterOption={ matchesLanguageOption }
        loading={ lookupLoading }
        onChange={ (value: string | undefined) => { setDraft(value) } }
        options={ addableOptions }
        placeholder={ t('classification-store.labels.language-to-add') }
        showSearch
        style={ { minWidth: 140 } }
        value={ draft }
      />
      <IconTextButton
        disabled={ draft === undefined || draft === '' }
        icon={ { value: 'new' } }
        onClick={ add }
      >
        {t('classification-store.labels.new-language-column')}
      </IconTextButton>
    </Flex>
  )
}
