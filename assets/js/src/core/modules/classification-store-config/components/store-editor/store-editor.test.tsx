/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * The store editor offers the four configuration surfaces of a store, with the store-level
 * sub-group vocabulary right after the keys.
 */

// antd-style ships untranspiled ESM, which jest does not transform; only the tab bar matters here.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// Only reachable for closable tabs, and its import chain pulls in the whole SDK barrel
jest.mock('@Pimcore/components/tabs/tab-context-menu', () => ({
  TabContextMenu: () => null
}))

// icons resolve through the dependency injection container, which is not set up here
jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: ({ value }: { value: string }) => <span data-icon={ value } />
}))

jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/store-identifier', () => ({
  StoreIdentifier: () => <span data-testid="store-identifier" />
}))

jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/store-engine-indicator', () => ({
  StoreEngineIndicator: () => <span data-testid="store-engine" />
}))
jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/tabs/keys-tab', () => ({
  KeysTab: () => null
}))
jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/tabs/groups-tab', () => ({
  GroupsTab: () => null
}))
jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/tabs/collections-tab', () => ({
  CollectionsTab: () => null
}))
jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/tabs/sub-groups-tab', () => ({
  SubGroupsTab: () => <div data-testid="sub-groups-tab" />
}))
jest.mock('@Pimcore/modules/classification-store-config/components/store-editor/tabs/labels-tab', () => ({
  LabelsTab: () => null
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import userEvent from '@testing-library/user-event'
// eslint-disable-next-line import/first
import { StoreEditor } from './store-editor'

const ACTIONS = 'import-export-actions'
const FOOTER_SELECTOR = '.content-toolbar-sidebar-layout__toolbar'

// The footer's horizontal scroll observes its size, which jsdom does not provide.
beforeAll(() => {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    writable: true,
    value: class {
      observe (): void {}
      unobserve (): void {}
      disconnect (): void {}
    }
  })
})

describe('StoreEditor', () => {
  it('offers the sub groups tab second, between the keys and groups tabs', () => {
    render(<StoreEditor storeId={ 1 } />)

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'classification-store.tabs.keys',
      'classification-store.tabs.sub-groups',
      'classification-store.tabs.groups',
      'classification-store.tabs.collections',
      'classification-store.tabs.localization'
    ])
  })

  it('gives each tab its own icon', () => {
    render(<StoreEditor storeId={ 1 } />)

    expect(screen.getAllByRole('tab').map((tab) => tab.querySelector('[data-icon]')?.getAttribute('data-icon'))).toEqual([
      'group-by-keys',
      'subgroups',
      'group',
      'collection',
      'translations'
    ])
  })

  it('shows the sub groups tab when it is selected', async () => {
    render(<StoreEditor storeId={ 1 } />)

    await userEvent.click(screen.getByRole('tab', { name: 'classification-store.tabs.sub-groups' }))

    expect(screen.getByTestId('sub-groups-tab')).toBeInTheDocument()
  })

  it('carries the export and import actions in the footer, as the class definition editor does', () => {
    const { container } = render(
      <StoreEditor
        importExportActions={ <span data-testid={ ACTIONS } /> }
        storeId={ 1 }
      />
    )

    expect(container.querySelector(FOOTER_SELECTOR)).toContainElement(screen.getByTestId(ACTIONS))
  })

  it('leaves them out of the tab bar they used to sit in', () => {
    const { container } = render(
      <StoreEditor
        importExportActions={ <span data-testid={ ACTIONS } /> }
        storeId={ 1 }
      />
    )

    expect(container.querySelector('.ant-tabs-nav')).not.toContainElement(screen.getByTestId(ACTIONS))
  })

  it('shows the store identifier in the footer toolbar, not the tab bar', () => {
    const { container } = render(<StoreEditor storeId={ 1 } />)

    expect(container.querySelector(FOOTER_SELECTOR)).toContainElement(screen.getByTestId('store-identifier'))
    expect(container.querySelector('.ant-tabs-nav')).not.toContainElement(screen.getByTestId('store-identifier'))
  })

  it('shows the engine indicator in the footer toolbar, not the tab bar', () => {
    const { container } = render(<StoreEditor storeId={ 1 } />)

    expect(container.querySelector(FOOTER_SELECTOR)).toContainElement(screen.getByTestId('store-engine'))
    expect(container.querySelector('.ant-tabs-nav')).not.toContainElement(screen.getByTestId('store-engine'))
  })
})
