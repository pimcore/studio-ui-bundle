/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactElement } from 'react'
import { Flex } from '@Pimcore/components/flex/flex'
import { Input, Tooltip } from 'antd'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { ButtonGroup } from '@Pimcore/components/button-group/button-group'
import { useTranslation } from 'react-i18next'
import { toCssDimension } from '@Pimcore/utils/css'
import { isEmpty } from 'lodash'
import { isSafeUrl } from '@Pimcore/utils/safe-url'
import { useFieldWidth } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/providers/field-width/use-field-width'
import { actionTooltipDelay } from '@Pimcore/components/tooltip/tooltip'

interface ExternalImageFooterProps {
  value?: string
  onChange: (value?: string) => void
  inputWidth?: number
  disabled?: boolean
  placeholder?: string
}

export const ExternalImageFooter = (props: ExternalImageFooterProps): React.JSX.Element => {
  const { t } = useTranslation()
  const fieldWidth = useFieldWidth()

  const onChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    props.onChange(e.target.value)
  }

  const emptyValue = (): void => {
    props.onChange(undefined)
  }

  const openUrlDisabled = isEmpty(props.value) || !isSafeUrl(props.value)

  const openUrl = (): void => {
    if (!openUrlDisabled) {
      window.open(props.value, '_blank')
    }
  }

  const inputWidth = toCssDimension(props.inputWidth)

  const buttons: ReactElement[] = [
    <Tooltip
      key="external-image-open-url"
      mouseEnterDelay={ actionTooltipDelay }
      title={ t('open') }
    >
      <IconButton
        disabled={ openUrlDisabled }
        icon={ { value: 'open-folder' } }
        onClick={ openUrl }
      />
    </Tooltip>
  ]

  if (props.disabled !== true) {
    buttons.push(
      <Tooltip
        key="external-image-delete"
        mouseEnterDelay={ actionTooltipDelay }
        title={ t('set-to-null') }
      >
        <IconButton
          disabled={ isEmpty(props.value) }
          icon={ { value: 'trash' } }
          onClick={ emptyValue }
        />
      </Tooltip>
    )
  }

  return (
    <Flex
      className="w-full"
      gap="extra-small"
    >
      <Input
        disabled={ props.disabled }
        onChange={ onChange }
        placeholder={ props.placeholder }
        style={ { maxWidth: toCssDimension(inputWidth, fieldWidth.large), width: toCssDimension(inputWidth, fieldWidth.large) } }
        value={ props.value }
      />
      <ButtonGroup
        items={ buttons }
        noSpacing
      />

    </Flex>
  )
}
