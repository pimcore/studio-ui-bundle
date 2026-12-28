/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type Form, type FormItemProps } from 'antd'
import React, { isValidElement, useMemo } from 'react'
import { KeyedFormItemControl } from './keyed-form-item-control'
import { VirtualItem } from '../../../item/virtual-item'

export interface KeyedFormItemProps {
  Component: typeof Form.Item
  componentProps: FormItemProps
}

const KeyedFormItem = ({ Component, componentProps }: KeyedFormItemProps): React.JSX.Element => {
  const { children, ...baseProps } = componentProps
  const currentChildren = children as unknown as React.ReactNode
  const childId = isValidElement<{ id?: string }>(currentChildren) ? currentChildren.props.id : undefined
  const id = childId ?? baseProps.id

  return useMemo(() => (
    <VirtualItem
      { ...baseProps }
      id={ id }
    >
      <KeyedFormItemControl getValueFromEvent={ baseProps.getValueFromEvent }>
        { currentChildren }
      </KeyedFormItemControl>
    </VirtualItem>
  ), [baseProps.name, baseProps.rules, id, baseProps.htmlFor])
}

const memoedKeyedFormItem = React.memo(KeyedFormItem)
export { memoedKeyedFormItem as KeyedFormItem }
