/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useState, useEffect } from 'react'
import { DetailTab } from '@Pimcore/modules/user/roles/detail/tabs/detail-tab'
import { useRoleHelper } from '@Pimcore/modules/user/roles/hooks/use-roles-helper'
import { Content } from '@Pimcore/components/content/content'
import { selectRoleById } from '@Pimcore/modules/user/roles/roles-slice'
import { store } from '@Pimcore/app/store'
import { Tabs } from '@Pimcore/components/tabs/tabs'
import {
  ContentLayout
} from '@Pimcore/components/content-layout/content-layout'
import { Toolbar } from '@Pimcore/modules/user/roles/toolbar/toolbar'
import { useStyle } from '@Pimcore/modules/user/roles/detail/detail.styles'
import { useTranslation } from 'react-i18next'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { Popconfirm } from 'antd'
import { useRoleDraft } from '@Pimcore/modules/user/roles/hooks/use-roles-draft'
import { useUserDraft } from '@Pimcore/modules/auth/hooks/use-user-draft'

interface IDetailProps {
  onRemoveRole: (id: any, parentId: any) => void
  onCloneRole: (data: any, parentId: any) => void
}

const Detail = ({ onCloneRole, onRemoveRole, ...props }: IDetailProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { styles } = useStyle()
  const classNames = ['detail-tabs', styles.detailTabs]
  const modal = useFormModal()
  const { user } = useUserDraft()

  const { openRole, closeRole, removeRole, cloneRole, getAllIds, activeId } = useRoleHelper()
  const { role } = useRoleDraft(activeId)
  const [popConfirmOpen, setPopConfirmOpen] = useState<number | null>(null)

  const triggerConfirm = (id: number): void => {
    closeRole(id)
  }

  const onHandleClose = (key: string): void => {
    const id = parseInt(key)
    const role = selectRoleById(store.getState(), id)

    if (role?.modified && popConfirmOpen === null) {
      if (user?.allowDirtyClose) {
        triggerConfirm(id)
      } else {
        setPopConfirmOpen(id)
      }
      return
    }

    if (!role?.modified) {
      triggerConfirm(id)
      return
    }

    if (popConfirmOpen !== null) {
      setPopConfirmOpen(null)
    }
  }

  const handleCloneRole = (): void => {
    modal.input({
      title: t('roles.clone-item'),
      label: t('roles.clone-item.label'),
      onOk: async (value: string) => {
        const data = await cloneRole({ id: activeId, name: value })

        if (data !== undefined) {
          onCloneRole(data, role?.parentId ?? 0)
        }
      }
    })
  }

  const handleRemoveRole = (): void => {
    modal.confirm({
      title: t('roles.remove-role'),
      content: t('roles.remove-role.text', { name: role?.name ?? '' }),
      okText: t('element.delete.confirmation.ok'),
      cancelText: t('button.cancel'),
      onOk: async () => {
        triggerConfirm(activeId)
        await removeRole({ id: activeId })
        onRemoveRole(activeId, role?.parentId ?? 0)
      }
    })
  }

  useEffect(() => {
    setPopConfirmOpen(null)
  }, [role])

  if (activeId === undefined) {
    return <Content none></Content>
  }

  return (
    <ContentLayout
      renderToolbar={
        <Toolbar
          id={ activeId }
          onCloneRole={ handleCloneRole }
          onRemoveRole={ handleRemoveRole }
        />
      }
    >
      <div className={ classNames.join(' ') }>
        <Tabs
          activeKey={ activeId.toString() }
          items={ getAllIds.map((id) => ({
            key: id.toString(),
            label: <Popconfirm
              onCancel={ () => { setPopConfirmOpen(null) } }
              onConfirm={ () => { triggerConfirm(id) } }
              open={ popConfirmOpen === id }
              title={ t('widget-manager.tab-title.close-confirmation') }
                   >
              {selectRoleById(store.getState(), id)?.name} {selectRoleById(store.getState(), id)?.modified ? '*' : ''}
            </Popconfirm>
          }))
          }
          onChange={ (id: string) => { openRole(Number(id)) } }
          onClose={ onHandleClose }
        />
        <Content className={ 'detail-tabs__content' }>
          <DetailTab id={ activeId } />
        </Content>
      </div>
    </ContentLayout>
  )
}

export { Detail }
