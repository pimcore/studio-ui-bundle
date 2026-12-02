/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { Button } from '@Pimcore/components/button/button'
import { useLanguageSelection } from '@Pimcore/components/language-selection/provider/use-language-selection'
import React, { useState } from 'react'

export interface LocalizationSwitchProps {
  initialValue?: string
  onChange?: (value: string) => void
  /**
   * When the user's language permissions exclude the language independent ("default") column, the
   * option must not be offered at all - otherwise it shows up empty and seemingly editable.
   */
  allowLanguageIndependentValue?: boolean
}

export const LocalizationSwitch = (props: LocalizationSwitchProps): React.JSX.Element => {
  const { allowLanguageIndependentValue = true } = props
  const { currentLanguage } = useLanguageSelection()
  const [value, setValue] = useState<string>(props.initialValue ?? 'default')

  const toggle = (): void => {
    const next = value === 'default' ? 'current-language' : 'default'
    setValue(next)
    props.onChange?.(next)
  }

  const label = value === 'current-language'
    ? `Current language (${currentLanguage.toUpperCase()})`
    : 'Default'

  if (!allowLanguageIndependentValue) {
    return (
      <Button
        size='small'
        type='default'
      >
        {`Current language (${currentLanguage.toUpperCase()})`}
      </Button>
    )
  }

  return (
    <Button
      onClick={ toggle }
      size='small'
      type='default'
    >
      {label}
    </Button>
  )
}
