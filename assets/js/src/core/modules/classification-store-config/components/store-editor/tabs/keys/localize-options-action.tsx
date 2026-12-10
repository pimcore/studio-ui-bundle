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
import { useTranslation } from 'react-i18next'
import { Button } from '@Pimcore/components/button/button'
import { Flex } from '@Pimcore/components/flex/flex'
import { Form } from '@sdk/components'
import { type DraftSelectOption } from '../shared/draft-vocabulary'

interface ILocalizeOptionsActionProps {
  /** Takes the option list the form holds at the moment of the click. */
  onOpen: (options: DraftSelectOption[]) => void
}

/**
 * The way into the option-label editor, rendered by the shared options panel directly under the
 * options grid - beside the options whose labels it writes, rather than somewhere above the form.
 *
 * It is mounted inside the definition form, which is the point: the vocabulary it hands the editor
 * is the one on screen, including rows added or renamed since the dialog was opened and never
 * saved. The editor keeps its own dialog and its own save.
 */
export const LocalizeOptionsAction = ({ onOpen }: ILocalizeOptionsActionProps): React.JSX.Element => {
  const { t } = useTranslation()
  // Watched rather than read on the click, so this component re-renders with the grid and hands
  // over the same list the user is looking at.
  const options = Form.useWatch<DraftSelectOption[] | undefined>('options')

  return (
    <Flex justify="flex-start">
      <Button onClick={ () => { onOpen(options ?? []) } }>
        {t('classification-store.option-labels.localize-options')}
      </Button>
    </Flex>
  )
}
