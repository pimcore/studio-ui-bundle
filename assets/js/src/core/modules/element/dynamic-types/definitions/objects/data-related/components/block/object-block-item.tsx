/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { ToolStripBox } from '@Pimcore/components/toolstrip/box/tool-strip-box'
import { ToolStrip } from '@Pimcore/components/toolstrip/tool-strip'
import { ObjectComponent } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/object-component'
import React, { useMemo } from 'react'
import { type ObjectBlockProps } from './object-block'
import { type AbstractObjectDataDefinition } from '../../dynamic-type-object-data-abstract'
import { Form, type FormItemProps } from '@Pimcore/components/form/form'
import { BlockToolStrip } from '@Pimcore/components/block/block-tool-strip'
import { CombinedFieldNameProvider } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/combined-field-name-provider/combined-field-name-provider'
import { combineNoteditable } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/noteditable'
import { Flex } from '@sdk/components'

export interface ObjectBlockItemProps {
  field: number
  noteditable: AbstractObjectDataDefinition['noteditable']
  children: ObjectBlockProps['children']
  disallowReorder: boolean
  disallowAdd: boolean
  disallowDelete: boolean
  name: FormItemProps['name']
}

export const ObjectBlockItem = (props: ObjectBlockItemProps): React.JSX.Element => {
  const { field, noteditable, children } = props

  return useMemo(() => (
    <ToolStripBox
      docked={ false }
      key={ field }
      renderToolStripStart={
        noteditable === false && (
        <ToolStrip>
          <BlockToolStrip
            disallowAdd={ props.disallowAdd }
            disallowDelete={ props.disallowDelete }
            disallowReorder={ props.disallowReorder }
            field={ field }
          />
        </ToolStrip>
        ) }
    >
      <Flex
        gap={ 'extra-small' }
        vertical
      >
        {
            Array.isArray(children)
              ? children.map((child, index) => {
                  return (
                    <CombinedFieldNameProvider
                      combinedFieldNameParent={ [...(Array.isArray(props.name) ? props.name : [props.name])] }
                      fieldPathParent={ [...(Array.isArray(props.name) ? props.name : [props.name]), field] }
                      key={ index }
                    >
                      <Form.Group
                        name={ field }
                      >
                        <ObjectComponent
                          key={ field }
                          { ...child }
                          noteditable={ combineNoteditable(noteditable, child.noteditable) }
                        />
                      </Form.Group>
                    </CombinedFieldNameProvider>
                  )
                })
              : undefined
        }
      </Flex>
    </ToolStripBox>
  ), [field, noteditable, children, props.disallowAdd, props.disallowDelete, props.disallowReorder, props.name])
}
