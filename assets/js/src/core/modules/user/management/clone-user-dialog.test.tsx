/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

const mockModalInput = jest.fn()
const mockToolbarProps: { onCloneUser?: () => void } = {}
const mockTreeProps: { onActionsClick?: (key: string | number, action: string) => void } = {}

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/components/modal/form-modal/hooks/use-form-modal', () => ({
  useFormModal: () => ({ input: mockModalInput, confirm: jest.fn() })
}))
jest.mock('@Pimcore/modules/user/hooks/use-user-management-helper', () => ({
  useUserManagementHelper: () => ({
    openUser: jest.fn(),
    closeUser: jest.fn(),
    removeUser: jest.fn(),
    cloneUser: jest.fn(),
    moveUserById: jest.fn(),
    addNewUser: jest.fn(),
    addNewFolder: jest.fn(),
    removeFolder: jest.fn(),
    getAllIds: [42],
    activeId: 42
  })
}))
jest.mock('@Pimcore/modules/user/hooks/use-user-management-draft', () => ({
  useUserManagementDraft: () => ({ user: { id: 42, name: 'editor', parentId: 0 } })
}))
jest.mock('@Pimcore/modules/auth/hooks/use-user-draft', () => ({ useUserDraft: () => ({ user: { id: 1 } }) }))
jest.mock('@Pimcore/modules/user/user-management-slice', () => ({ selectUserById: () => undefined }))
jest.mock('@Pimcore/app/store', () => ({ store: { getState: () => ({}) } }))
jest.mock('@Pimcore/modules/user/management/detail/tabs/user-detail-tab', () => ({ UserDetailTab: () => null }))
jest.mock('@Pimcore/modules/user/management/detail/management-detail.styles', () => ({
  useStyle: () => ({ styles: {} })
}))
jest.mock('@Pimcore/modules/user/management/tree/tree-container.styles', () => ({
  useStyle: () => ({ styles: {} })
}))
jest.mock('@Pimcore/modules/user/management/tree/tree-autocomplete', () => ({ TreeAutocomplete: () => null }))
jest.mock('@Pimcore/modules/user/management/toolbar/toolbar-tree', () => ({ ToolbarTree: () => null }))
jest.mock('@Pimcore/modules/user/management/toolbar/toolbar', () => ({
  Toolbar: (props: { onCloneUser?: () => void }) => {
    mockToolbarProps.onCloneUser = props.onCloneUser

    return null
  }
}))
jest.mock('@Pimcore/components/tree-element/tree-element', () => ({
  TreeElement: (props: { onActionsClick?: (key: string | number, action: string) => void }) => {
    mockTreeProps.onActionsClick = props.onActionsClick

    return null
  }
}))
jest.mock('@Pimcore/components/tabs/tabs', () => ({ Tabs: () => null }))
jest.mock('@Pimcore/components/content/content', () => ({
  Content: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
}))
jest.mock('@Pimcore/components/content-layout/content-layout', () => ({
  ContentLayout: ({ children, renderToolbar }: { children?: React.ReactNode, renderToolbar?: React.ReactNode }) => (
    <div>
      {renderToolbar}
      {children}
    </div>
  )
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import fs from 'fs'
// eslint-disable-next-line import/first
import path from 'path'
// eslint-disable-next-line import/first
import { render } from '@testing-library/react'
// eslint-disable-next-line import/first
import { ManagementDetail } from './detail/management-detail'
// eslint-disable-next-line import/first
import { TreeContainer } from './tree/tree-container'

const translationFile = path.resolve(__dirname, '../../../../../../../translations/studio.en.yaml')
const translationKeys = new Set(
  fs.readFileSync(translationFile, 'utf8')
    .split('\n')
    .map((line) => /^([^\s#:][^:]*):/.exec(line)?.[1])
    .filter((key): key is string => key !== undefined)
)

const expectTranslatedCloneDialog = (): void => {
  expect(mockModalInput).toHaveBeenCalledTimes(1)

  const { title, label } = mockModalInput.mock.calls[0][0]

  expect(title).toBe('user-management.clone-user')
  expect(label).toBe('user-management.clone-user.text')
  expect(translationKeys).toContain(title)
  expect(translationKeys).toContain(label)
}

describe('clone user dialog', () => {
  beforeEach(() => {
    mockModalInput.mockClear()
  })

  it('uses translated texts when opened from the detail toolbar', () => {
    render(
      <ManagementDetail
        onCloneUser={ jest.fn() }
        onRemoveItem={ jest.fn() }
      />
    )

    mockToolbarProps.onCloneUser?.()

    expectTranslatedCloneDialog()
  })

  it('uses translated texts when opened from the tree context menu', () => {
    render(
      <TreeContainer
        expandedKeys={ [] }
        onLoadTreeData={ jest.fn() }
        onReloadTree={ jest.fn() }
        onSetExpandedKeys={ jest.fn() }
        onUpdateTreeData={ jest.fn() }
        treeData={ [] }
      />
    )

    mockTreeProps.onActionsClick?.(42, 'clone-user')

    expectTranslatedCloneDialog()
  })
})
