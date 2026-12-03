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
import { Icon } from '@Pimcore/components/icon/icon'
import { Tooltip } from '@Pimcore/components/tooltip/tooltip'

/**
 * Read-only marker that a key holds a value per language; it cannot change the flag.
 * The status is carried by an image role rather than by a bare labelled span, which a screen
 * reader does not reliably announce.
 */
export const LocalizedKeyIndicator = (): React.JSX.Element => {
  const { t } = useTranslation()

  return (
    <Tooltip title={ t('classification-store.key-localized-tooltip') }>
      <span
        aria-label={ t('classification-store.key-localized') }
        role='img'
      >
        <Icon value='translate' />
      </span>
    </Tooltip>
  )
}
