/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { Dropdown, type DropdownMenuProps } from '@Pimcore/components/dropdown/dropdown'
import React, { useMemo } from 'react'
import { IconTextButton } from '@Pimcore/components/icon-text-button/icon-text-button'
import { Icon } from '@Pimcore/components/icon/icon'
import { Flex } from '@Pimcore/components/flex/flex'
import { useTranslation } from 'react-i18next'
import { useKeyedListContext } from '@Pimcore/components/form/controls/keyed-list/provider/keyed-list/use-keyed-list-value'
import { sortByLabel } from './utils/sort-by-label'

export interface ObjectBrickAddButtonProps {
  allowedTypes: string[]
  addedKeys: string[]
  objectBrick: any[]
  onRemove: (key: string) => void
  canAdd?: boolean
}

export const ObjectBrickAddButton = (props: ObjectBrickAddButtonProps): React.JSX.Element => {
  const { allowedTypes, addedKeys, objectBrick, onRemove, canAdd = true } = props
  const { t, i18n } = useTranslation()
  const { operations } = useKeyedListContext()

  const dropdownItems: DropdownMenuProps['items'] = useMemo(() => {
    const getLabel = (type: string): string => {
      const title = objectBrick?.find(item => item.key === type)?.title
      return title === '' || title === undefined ? type : t(title as string)
    }

    return sortByLabel(allowedTypes.map((type) => ({ type, label: getLabel(type) })), i18n.language)
      .map(({ type, label }) => {
        const isAdded = addedKeys.includes(type)
        return {
          key: type,
          disabled: !isAdded && !canAdd,
          label: (
            <Flex
              align="center"
              justify="space-between"
              style={ { width: '100%' } }
            >
              <span>{ label }</span>
              <Icon value={ isAdded ? 'close' : 'new' } />
            </Flex>
          ),
          onClick: (e: any) => {
            e.domEvent.stopPropagation()
            if (isAdded) {
              onRemove(type)
            } else {
              operations.add(type, {})
            }
          }
        }
      })
  }, [allowedTypes, addedKeys, objectBrick, t, i18n.language, canAdd])

  return (
    <Dropdown
      menu={ { items: dropdownItems } }
    >
      <IconTextButton
        icon={ { value: 'edit-pen' } }
        onClick={ (e) => { e.stopPropagation() } }
      >{ t('edit') }</IconTextButton>
    </Dropdown>
  )
}
