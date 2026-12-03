/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { render, screen, waitFor } from '@testing-library/react'
import { Input } from 'antd'
import React from 'react'
import { SearchInputFocusContext, useSearchInputFocus } from './search-input-focus'

const TabSearchInput = ({ tabKey }: { tabKey: string }): React.JSX.Element => {
  const ref = useSearchInputFocus(tabKey)

  return (
    <Input
      aria-label={ tabKey }
      ref={ ref }
    />
  )
}

interface SearchTabsProps {
  activeTabKey?: string
  hasLoadedDataObjects?: boolean
}

const SearchTabs = ({ activeTabKey, hasLoadedDataObjects = true }: SearchTabsProps): React.JSX.Element => (
  <SearchInputFocusContext.Provider value={ activeTabKey }>
    <TabSearchInput tabKey="All" />
    {hasLoadedDataObjects && <TabSearchInput tabKey="Data Objects" />}
    <button type="button">Filter</button>
  </SearchInputFocusContext.Provider>
)

describe('Quick Search input focus', () => {
  it('focuses the input after the modal opens and when switching between mounted search tabs', () => {
    const { rerender } = render(<SearchTabs />)
    const allInput = screen.getByRole('textbox', { name: 'All' })
    const dataObjectsInput = screen.getByRole('textbox', { name: 'Data Objects' })

    expect(allInput).not.toHaveFocus()
    rerender(<SearchTabs activeTabKey="All" />)
    expect(allInput).toHaveFocus()

    rerender(<SearchTabs activeTabKey="Data Objects" />)
    expect(dataObjectsInput).toHaveFocus()

    const filter = screen.getByRole('button', { name: 'Filter' })
    filter.focus()
    rerender(<SearchTabs activeTabKey="Data Objects" />)
    expect(filter).toHaveFocus()

    rerender(<SearchTabs activeTabKey="Saved Searches" />)
    expect(filter).toHaveFocus()

    rerender(<SearchTabs activeTabKey="All" />)
    expect(allInput).toHaveFocus()
  })

  it('focuses the active tab input when its listing finishes loading', () => {
    const { rerender } = render(
      <SearchTabs
        activeTabKey="Data Objects"
        hasLoadedDataObjects={ false }
      />
    )
    expect(screen.getByRole('textbox', { name: 'All' })).not.toHaveFocus()

    rerender(<SearchTabs activeTabKey="Data Objects" />)
    expect(screen.getByRole('textbox', { name: 'Data Objects' })).toHaveFocus()
  })

  it('retries until the input accepts focus when its pane is still hidden', async () => {
    const { rerender } = render(<SearchTabs />)
    const dataObjectsInput = screen.getByRole('textbox', { name: 'Data Objects' })

    // Simulate the tab pane still being hidden on the first attempt: focus() is a no-op there.
    const focusSpy = jest.spyOn(HTMLInputElement.prototype, 'focus').mockImplementationOnce(() => {})

    rerender(<SearchTabs activeTabKey="Data Objects" />)
    expect(dataObjectsInput).not.toHaveFocus()

    await waitFor(() => { expect(dataObjectsInput).toHaveFocus() })
    focusSpy.mockRestore()
  })
})
