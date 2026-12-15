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
import { fireEvent, screen, within } from '@testing-library/react'
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'
import { VersionIdCell } from './version-id-cell'

interface VersionQueryState {
  data?: { items: Array<{ id: number, versionCount: number, date: number, user: { name?: string | null } }> }
  isLoading: boolean
  isError: boolean
  error?: unknown
}

let mockVersionQuery: VersionQueryState
const mockUseVersions = jest.fn((_args: unknown) => mockVersionQuery)
jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/versions/version-api-slice-enhanced', () => ({
  useVersionGetCollectionForElementByTypeAndIdQuery: (args: unknown) => mockUseVersions(args)
}))

jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useElementContext: () => ({ id: 31, elementType: 'data-object' })
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  GeneralError: class GeneralError extends Error {}
}))
jest.mock('@Pimcore/modules/app/error-handler/classes/api-error', () => ({
  __esModule: true,
  default: class ApiError {
    constructor (public readonly requestError: unknown) {}
  }
}))

// formatDateTime reads the user's locale from the store and formats through i18next.
jest.mock('@Pimcore/app/store', () => ({ store: { getState: () => ({}) } }))
jest.mock('@Pimcore/modules/auth/user/user-slice', () => ({ selectCurrentUser: () => ({}) }))
jest.mock('i18next', () => ({
  __esModule: true,
  default: { language: 'en', format: (date: Date) => date.toISOString() }
}))
jest.mock('@Pimcore/app/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }))

// The select's popup is a virtual list; a stand-in lists the options it was given and lets a test pick one.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, onChange }: {
    options: Array<{ value: number, label: React.ReactNode }>
    onChange: (value: number) => void
  }) => (
    <ul>
      {options.map((option) => (
        <li
          data-testid={ `version-option-${option.value}` }
          key={ option.value }
        >
          {option.label}
          <button
            onClick={ () => { onChange(option.value) } }
            type="button"
          >pick {option.value}</button>
        </li>
      ))}
    </ul>
  )
}))

const versions: VersionQueryState = {
  data: {
    items: [
      { id: 101, versionCount: 4, date: 1777629600, user: { name: 'editor' } },
      { id: 102, versionCount: 5, date: 1777716000, user: { name: null } }
    ]
  },
  isLoading: false,
  isError: false
}

const renderVersionIdCell = (value: unknown, editMode = false, onUpdateCellData = jest.fn()): ReturnType<typeof renderGridCell> =>
  renderGridCell(<VersionIdCell { ...buildGridCellProps({ value, onUpdateCellData }) } />, { editMode })

describe('VersionIdCell', () => {
  beforeEach(() => {
    mockVersionQuery = versions
    mockUseVersions.mockClear()
    mockTrackError.mockClear()
  })

  it('loads every version of the element in the current editor', () => {
    renderVersionIdCell(101)

    expect(mockUseVersions).toHaveBeenCalledWith({ elementType: 'data-object', id: 31, page: 1, pageSize: 9999 })
  })

  it('shows the version number, not the version id, of the selected version', () => {
    const { container } = renderVersionIdCell(102)

    expect(container).toHaveTextContent(/^5$/)
  })

  it('shows the raw id while the versions are loading', () => {
    mockVersionQuery = { isLoading: true, isError: false }

    const { container } = renderVersionIdCell(101)

    expect(container).toHaveTextContent(/^101$/)
  })

  it('offers each version with its number, author and date', () => {
    renderVersionIdCell(101, true)

    const first = within(screen.getByTestId('version-option-101'))
    expect(first.getByText('4')).toBeInTheDocument()
    expect(first.getByText('| editor', { exact: false })).toBeInTheDocument()
    expect(first.getByText(new Date(1777629600 * 1000).toISOString())).toBeInTheDocument()
  })

  it('names a version without an author "not found"', () => {
    renderVersionIdCell(101, true)

    expect(within(screen.getByTestId('version-option-102')).getByText('| not found', { exact: false })).toBeInTheDocument()
  })

  it('saves the picked version id and leaves edit mode', () => {
    const onUpdateCellData = jest.fn()
    const { editModeChanges } = renderVersionIdCell(101, true, onUpdateCellData)

    fireEvent.click(screen.getByRole('button', { name: 'pick 102' }))

    expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 102 }))
    expect(editModeChanges).toHaveBeenLastCalledWith(false)
  })

  // The error is tracked in the render body rather than an effect, so every re-render of a
  // failed cell (e.g. entering edit mode) reports it again.
  it('reports a failed version request as an API error on every render', () => {
    const error = { status: 500 }
    mockVersionQuery = { isLoading: false, isError: true, error }

    const { rerender } = renderVersionIdCell(101)
    const afterFirstRender = mockTrackError.mock.calls.length
    rerender(<VersionIdCell { ...buildGridCellProps({ value: 101 }) } />)

    expect(afterFirstRender).toBeGreaterThan(0)
    expect(mockTrackError.mock.calls.length).toBeGreaterThan(afterFirstRender)
    expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: error }))
  })
})
