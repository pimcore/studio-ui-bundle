/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactNode } from 'react'
import { Flex } from '@Pimcore/components/flex/flex'
import type { FormItemProps } from 'antd'
import { Icon } from '@Pimcore/components/icon/icon'
import {
  useInheritanceState
} from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/inheritance-state-provider/use-inheritance-state'
import { Tooltip } from '@Pimcore/components/tooltip/tooltip'
import { useTranslation } from 'react-i18next'
import { useItemOptional } from '@Pimcore/components/form/item/provider/item/use-item'
import { InheritanceButton } from '@Pimcore/modules/data-object/components/inheritance-button'
import { isNonEmptyString } from '@sdk/utils'
import { isUndefined } from 'lodash'
import { useFieldLabelTechnicalName } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/field-label-technical-name-provider'

export interface FieldLabelProps {
  name: FormItemProps['name']
  label?: ReactNode | string
  /** The label already carries the requested language and is rendered as-is instead of looked up. */
  labelTranslated?: boolean
  additionalIcons?: ReactNode
}

export const FieldLabel: React.FC<FieldLabelProps> = (props: FieldLabelProps): React.JSX.Element => {
  const itemContext = useItemOptional()
  const inheritanceStateContext = useInheritanceState()
  const inheritanceState = inheritanceStateContext?.getInheritanceState(itemContext?.name ?? props.name)
  const { t } = useTranslation()
  const technicalName = useFieldLabelTechnicalName()
  // A label that already carries the requested language is rendered as-is; every other one is looked up.
  const labelText = <span>{isNonEmptyString(props.label) && props.labelTranslated !== true ? t(props.label) : props.label}</span>

  return (
    <Flex
      align="center"
      gap="extra-small"
    >
      { inheritanceState?.inherited === true && !isUndefined(inheritanceState.objectId) && (
        <InheritanceButton
          objectId={ inheritanceState.objectId }
        />
      )}
      { inheritanceState?.inherited === true && isUndefined(inheritanceState.objectId) && (
        // Restored from an own value: the origin object is not known, so there is nothing to open.
        <Tooltip title={ t('inheritance-active-unknown-origin') }>
          <Icon value="inheritance-active" />
        </Tooltip>
      )}
      { inheritanceState?.inherited === 'broken' && (
        <Tooltip title={ t('inheritance-broken') }>
          <Icon value="inheritance-broken" />
        </Tooltip>
      ) }
      { props.additionalIcons }
      { isNonEmptyString(technicalName)
        ? <Tooltip title={ technicalName }>{ labelText }</Tooltip>
        : labelText }
    </Flex>
  )
}
