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
import { render, screen, within } from '@testing-library/react'

const TOP_BAR = 'top-bar'
const TOOLBAR = 'toolbar'
const EXPORT = 'export'
const IMPORT = 'import'
const RELOAD = 'toolbar.reload'

// antd-style ships untranspiled ESM, which jest does not transform.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/app/api/pimcore/route', () => ({ getPrefix: () => '/pimcore-studio/api' }))

jest.mock('@Pimcore/app/store', () => ({
  useAppDispatch: () => jest.fn(),
  injectSliceWithState: jest.fn()
}))

jest.mock('@sdk/app', () => ({ useAppDispatch: () => jest.fn() }))

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/tags/tags-api-slice-enhanced', () => ({
  api: { util: { invalidateTags: jest.fn() } }
}))

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/notes-and-events/notes-and-events-api-slice-enhanced', () => ({
  api: { util: { invalidateTags: jest.fn() } }
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  GeneralError: class MockGeneralError extends Error {}
}))

jest.mock('@Pimcore/modules/tags/hooks/use-tag-config', () => ({
  useTagConfig: () => ({
    tags: [],
    tagsFetching: false,
    tagsLoading: false,
    rootTagFolder: { id: 0, text: 'All Tags', children: [] },
    moveTargetTags: [],
    moveTargetTagsFetching: false,
    moveTargetTagsFailed: false
  })
}))

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/tags/components/tags-tree/create-tree-structure', () => ({
  createTreeStructure: () => []
}))

// The Editor contexts the shared export and import view also reads; their providers drag the whole app in.
jest.mock('@Pimcore/modules/field-definitions/components/editor/settings-provider', () => ({
  useSettings: () => ({})
}))

jest.mock('@Pimcore/modules/field-definitions/components/editor/items/provider', () => ({
  useItems: () => ({})
}))

jest.mock('@Pimcore/modules/field-definitions/components/editor/items/detail/refresh-provider', () => ({
  useRefresh: () => ({ refreshLayout: jest.fn() })
}))

jest.mock('@Pimcore/components/import-modal/import-modal', () => ({ ImportModal: () => null }))

jest.mock('@Pimcore/components/modal/form-modal/hooks/use-form-modal', () => ({
  useFormModal: () => ({ confirm: jest.fn(), input: jest.fn() })
}))

jest.mock('@Pimcore/modules/tags/components/edit-tag-modal/edit-tag-modal', () => ({ EditTagModal: () => null }))

jest.mock('@Pimcore/components/tree-element/tree-element', () => ({ TreeElement: () => null }))

jest.mock('@Pimcore/components/content/content', () => ({
  Content: ({ children }: any) => <div>{children}</div>
}))

jest.mock('@Pimcore/components/content-layout/content-layout', () => ({
  ContentLayout: ({ children, renderToolbar, renderTopBar }: any) => (
    <>
      <div data-testid="top-bar">{renderTopBar}</div>
      {children}
      <div data-testid="toolbar">{renderToolbar}</div>
    </>
  )
}))

jest.mock('@Pimcore/components/horizontal-scroll/horizontal-scroll', () => ({
  HorizontalScroll: ({ children }: any) => <>{children}</>
}))

jest.mock('@Pimcore/components/title/title', () => ({
  Title: ({ children }: any) => <h1>{children}</h1>
}))

jest.mock('@Pimcore/components/search-input/search-input', () => ({ SearchInput: () => <input /> }))

jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: ({ 'aria-label': label }: any) => <button aria-label={ label } />
}))

jest.mock('@Pimcore/components/icon-text-button/icon-text-button', () => ({
  IconTextButton: ({ children }: any) => <button>{children}</button>
}))

jest.mock('@sdk/components', () => ({
  ButtonGroup: ({ items }: any) => <div>{items}</div>,
  Dropdown: ({ children }: any) => <div>{children}</div>,
  Icon: ({ value }: any) => <i>{value}</i>,
  IconTextButton: ({ children }: any) => <button>{children}</button>,
  useMessage: () => ({ success: jest.fn() })
}))

jest.mock('i18next', () => ({ t: (key: string) => key }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const { TagConfigurationContainer } = jest.requireActual('./tag-configuration-container')

describe('TagConfigurationContainer', () => {
  it('shows export and import on the left of the bottom toolbar and reload on the right', () => {
    render(<TagConfigurationContainer />)

    const toolbar = within(screen.getByTestId(TOOLBAR))
    const exportButton = toolbar.getByRole('button', { name: EXPORT })
    const importButton = toolbar.getByRole('button', { name: IMPORT })
    const reloadButton = toolbar.getByRole('button', { name: RELOAD })

    expect(toolbar.getAllByRole('button')).toEqual([exportButton, importButton, reloadButton])

    // The row pushes its two children to opposite ends: the actions left, reload right.
    const row = reloadButton.parentElement
    expect(row).toHaveClass('ant-flex-justify-space-between')
    expect(row?.children).toHaveLength(2)
    expect(row?.firstElementChild).toContainElement(exportButton)
    expect(row?.firstElementChild).toContainElement(importButton)
  })

  it('keeps export and import out of the header', () => {
    render(<TagConfigurationContainer />)

    const topBar = within(screen.getByTestId(TOP_BAR))

    expect(topBar.getByRole('button', { name: 'tag-configuration.new' })).toBeInTheDocument()
    expect(topBar.queryByRole('button', { name: EXPORT })).not.toBeInTheDocument()
    expect(topBar.queryByRole('button', { name: IMPORT })).not.toBeInTheDocument()
  })
})
