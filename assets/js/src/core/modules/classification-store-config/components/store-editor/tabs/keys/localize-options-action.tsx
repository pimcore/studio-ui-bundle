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

interface ILocalizeOptionsActionProps {
  onOpen: () => void
}

/**
 * The way into the option-label editor, rendered by the shared options panel directly under the
 * options grid - beside the options whose labels it writes, rather than somewhere above the form.
 *
 * It is mounted inside the definition form, so it sees the form's own state; the editor it opens
 * keeps its own dialog and its own save.
 */
export const LocalizeOptionsAction = ({ onOpen }: ILocalizeOptionsActionProps): React.JSX.Element => {
  const { t } = useTranslation()

  return (
    <Flex justify="flex-start">
      <Button onClick={ onOpen }>
        {t('classification-store.option-labels.localize-options')}
      </Button>
    </Flex>
  )
}
