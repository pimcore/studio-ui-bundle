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
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Input } from '@Pimcore/components/input/input'
import { Select } from '@Pimcore/components/select/select'

interface ILanguageColumnsProps {
  /** Every language a column may be shown for: what the store holds, plus what the installation enabled. */
  available: string[]
  /** The languages that currently have a column, in the order they are shown. */
  visible: string[]
  onChange: (languages: string[]) => void
  loading?: boolean
}

/**
 * Which languages have a column, and how a new one is started.
 *
 * The picker hides and shows; the box beside it adds. They are two gestures because they are two
 * decisions: hiding a column is a view, and starting a language is a deliberate act - which is why
 * the add path takes free text and the picker does not. A locale the installation has not enabled
 * is addable on purpose: the endpoints store any locale verbatim, and translations for a locale
 * that is switched on later is exactly the case this screen exists for.
 */
export const LanguageColumns = ({
  available,
  visible,
  onChange,
  loading = false
}: ILanguageColumnsProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [draft, setDraft] = useState('')

  const trimmed = draft.trim()
  const addable = trimmed !== '' && !visible.includes(trimmed)

  const add = (): void => {
    if (!addable) return

    onChange([...visible, trimmed])
    setDraft('')
  }

  return (
    <Flex
      align="center"
      gap="extra-small"
    >
      <Select
        aria-label={ t('classification-store.labels.show-hide-language') }
        loading={ loading }
        maxTagCount="responsive"
        mode="multiple"
        onChange={ onChange }
        options={ available.map((language) => ({ label: language, value: language })) }
        placeholder={ t('classification-store.labels.show-hide-language') }
        style={ { minWidth: 220 } }
        value={ visible }
      />
      <Input
        aria-label={ t('classification-store.labels.language-to-add') }
        onChange={ (event) => { setDraft(event.target.value) } }
        onPressEnter={ add }
        placeholder={ t('classification-store.labels.language-to-add') }
        style={ { width: 140 } }
        value={ draft }
      />
      <IconButton
        aria-label={ t('classification-store.labels.add-language') }
        disabled={ !addable }
        icon={ { value: 'new' } }
        onClick={ add }
        tooltip={ { title: t('classification-store.labels.add-language') } }
      />
    </Flex>
  )
}
