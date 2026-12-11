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
import { Content } from '@Pimcore/components/content/content'
import { ObjectComponent } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/object-component'
import { useObjectBrick } from './providers/use-object-brick'
import { Box } from '@Pimcore/components/box/box'
import {
  type AbstractObjectDataDefinition
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/dynamic-type-object-data-abstract'
import { type FormItemProps } from '@sdk/components'
import { CombinedFieldNameProvider } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/combined-field-name-provider/combined-field-name-provider'
import { combineNoteditable } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/noteditable'

export interface ObjectBrickItemProps {
  type: string
  noteditable?: Exclude<AbstractObjectDataDefinition['noteditable'], undefined>
  name: FormItemProps['name']
}

export const ObjectBrickItem = (props: ObjectBrickItemProps): React.JSX.Element => {
  const objectBrick = useObjectBrick()
  const { type } = props

  // @todo handle this cases as errors
  if (type === null || objectBrick === null) {
    return <></>
  }

  const { data, isLoading } = objectBrick

  if (isLoading === true) {
    return <Content loading />
  }

  const layoutDefinition = data.items.find(item => item.key === type)

  if (layoutDefinition === undefined) {
    throw new Error(`Object brick layout definition for type ${type} not found`)
  }

  return (
    <Box padding={ { x: 'small', y: 'small', top: 'none' } }>
      {layoutDefinition.children.map((child, index) => {
        return (
          <CombinedFieldNameProvider
            combinedFieldNameParent={ [...(Array.isArray(props.name) ? props.name : [props.name]), type] }
            key={ index }
          >
            <ObjectComponent
              { ...child }
              noteditable={ combineNoteditable(props.noteditable, child.noteditable) }
            />
          </CombinedFieldNameProvider>
        )
      })}
    </Box>
  )
}
