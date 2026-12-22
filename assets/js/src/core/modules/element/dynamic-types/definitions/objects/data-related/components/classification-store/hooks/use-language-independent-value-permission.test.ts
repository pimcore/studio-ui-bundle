/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useElementContext: () => ({ id: 42, elementType: 'data-object' })
}))

jest.mock('@Pimcore/modules/data-object/hooks/use-data-object-draft', () => ({
  useDataObjectDraft: jest.fn()
}))

jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: jest.fn()
}))

// eslint-disable-next-line import/first
import { renderHook } from '@testing-library/react'
// eslint-disable-next-line import/first
import { useUser } from '@Pimcore/modules/auth/hooks/use-user'
// eslint-disable-next-line import/first
import { useDataObjectDraft } from '@Pimcore/modules/data-object/hooks/use-data-object-draft'
// eslint-disable-next-line import/first
import { useLanguageIndependentValuePermission } from './use-language-independent-value-permission'

const mockUseDataObjectDraft = useDataObjectDraft as jest.MockedFunction<any>
const mockUseUser = useUser as jest.MockedFunction<any>

beforeEach(() => {
  mockUseUser.mockReturnValue({ isAdmin: false })
})

// The shape the permission has to be read from: the draft hook returns the data object under
// `dataObject`, and the workspace language permission is a comma separated string on it.
const givenLocalizedViewPermission = (localizedView: string | null | undefined): void => {
  mockUseDataObjectDraft.mockReturnValue(
    localizedView === undefined
      ? { dataObject: undefined }
      : { dataObject: { id: 42, permissions: { localizedView } } }
  )
}

describe('useLanguageIndependentValuePermission', () => {
  it('allows the language independent value while the data object is not loaded yet', () => {
    givenLocalizedViewPermission(undefined)

    expect(renderHook(useLanguageIndependentValuePermission).result.current).toBe(true)
  })

  it('allows the language independent value when no language permission is configured', () => {
    givenLocalizedViewPermission(null)

    expect(renderHook(useLanguageIndependentValuePermission).result.current).toBe(true)
  })

  it('allows the language independent value when the language list contains it', () => {
    givenLocalizedViewPermission('default,de')

    expect(renderHook(useLanguageIndependentValuePermission).result.current).toBe(true)
  })

  it('denies the language independent value when the language list leaves it out', () => {
    givenLocalizedViewPermission('de,en')

    expect(renderHook(useLanguageIndependentValuePermission).result.current).toBe(false)
  })

  // Admins are not restricted by workspaces, but the backend still reports the full list of
  // content languages for them ("en,de,fr", without "default"), which must not hide the column.
  it('allows the language independent value for an admin although the language list leaves it out', () => {
    mockUseUser.mockReturnValue({ isAdmin: true })
    givenLocalizedViewPermission('de,en')

    expect(renderHook(useLanguageIndependentValuePermission).result.current).toBe(true)
  })

  it('allows the language independent value for an admin while the data object is not loaded yet', () => {
    mockUseUser.mockReturnValue({ isAdmin: true })
    givenLocalizedViewPermission(undefined)

    expect(renderHook(useLanguageIndependentValuePermission).result.current).toBe(true)
  })
})
