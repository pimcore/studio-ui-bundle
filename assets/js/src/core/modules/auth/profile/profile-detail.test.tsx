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
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ProfileDetail } from './profile-detail'

const mockSetModifiedCells = jest.fn()
let mockUser: Record<string, unknown> = {}

jest.mock('@Pimcore/modules/auth/hooks/use-user-draft', () => ({
  useUserDraft: () => ({ user: mockUser, setModifiedCells: mockSetModifiedCells })
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

jest.mock('@Pimcore/components/form/form', () => ({
  Form: jest.requireActual('antd').Form
}))

jest.mock('@Pimcore/components/accordion/accordion', () => ({
  Accordion: ({ items }: { items: Array<{ key: string, children: React.ReactNode }> }) => (
    <>{items.map((item) => <div key={ item.key }>{item.children}</div>)}</>
  )
}))

jest.mock('@Pimcore/components/content/content', () => ({ Content: () => <div /> }))
jest.mock('@Pimcore/components/switch/switch', () => ({ Switch: () => <input type="checkbox" /> }))
jest.mock('@Pimcore/components/select/select', () => ({ Select: () => <select /> }))
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({ IconButton: () => <span /> }))
jest.mock('@Pimcore/modules/user/management/detail/tabs/settings/settings-helper', () => ({ generatePassword: jest.fn() }))
jest.mock('@Pimcore/modules/user/management/detail/tabs/settings/components/user-avatar', () => ({ UserAvatar: () => null }))
jest.mock('@Pimcore/modules/user/management/detail/tabs/settings/components/form/appearance-branding-accordion', () => ({ AppearanceBrandingAccordion: () => null }))
jest.mock('@Pimcore/modules/user/management/detail/tabs/settings/components/form/editor-settings-accordion', () => ({ EditorSettingsAccordion: () => null }))
jest.mock('@Pimcore/modules/user/management/detail/tabs/key-bindings/key-bindings', () => ({ KeyBindings: () => null }))
jest.mock('@Pimcore/modules/auth/profile/two-factor-accordion/two-factor-accordion', () => ({ TwoFactorAccordion: () => null }))
jest.mock('@Pimcore/modules/auth/profile/welcome-screen-fields/welcome-screen-fields', () => ({ WelcomeScreenFields: () => null }))

jest.mock('@Pimcore/modules/app/settings/hooks/use-settings', () => ({
  useSettings: () => ({ availableAdminLanguages: ['en'], validLocales: {} })
}))

jest.mock('@Pimcore/modules/translations/hooks/use-language-lookup', () => ({
  useLanguageLookup: () => ({ getDisplayName: (language: string) => language })
}))

jest.mock('@Pimcore/modules/auth/hooks/use-user-helper', () => ({
  useUserHelper: () => ({ updateUserImageInState: jest.fn() })
}))

jest.mock('@Pimcore/modules/user/hooks/use-merged-keybindings', () => ({
  useMergedKeyBindings: () => ({ mergedKeyBindings: [] })
}))

const currentPassword = 'user-profile.current-password'

const emailInput = (): HTMLInputElement => screen.getByLabelText('user-management.email')

const typeEmail = (value: string): void => { fireEvent.change(emailInput(), { target: { value } }) }

const profile = (email: string | null): Record<string, unknown> => ({ id: 7, email, modified: false })

describe('ProfileDetail: current password for a new email', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUser = profile('stored@example.com')
  })

  it('asks for it only while the email differs from the stored one', async () => {
    render(<ProfileDetail id={ 7 } />)

    expect(screen.queryByLabelText(currentPassword)).not.toBeInTheDocument()

    typeEmail('new@example.com')
    expect(await screen.findByLabelText(currentPassword)).toHaveAttribute('type', 'password')

    typeEmail('stored@example.com')
    await waitFor(() => { expect(screen.queryByLabelText(currentPassword)).not.toBeInTheDocument() })
  })

  it('asks for it when the stored email is removed', async () => {
    render(<ProfileDetail id={ 7 } />)

    typeEmail('')

    expect(await screen.findByLabelText(currentPassword)).toBeInTheDocument()
  })

  it('asks for it for a first email only once one is entered', async () => {
    mockUser = profile(null)
    render(<ProfileDetail id={ 7 } />)

    expect(screen.queryByLabelText(currentPassword)).not.toBeInTheDocument()

    typeEmail('new@example.com')
    expect(await screen.findByLabelText(currentPassword)).toBeInTheDocument()
  })

  it('stores the entry with the unsaved changes', async () => {
    render(<ProfileDetail id={ 7 } />)
    typeEmail('new@example.com')

    fireEvent.change(await screen.findByLabelText(currentPassword), { target: { value: 'current' } })

    await waitFor(() => { expect(mockSetModifiedCells).toHaveBeenCalledWith({ emailPassword: 'current' }) })
  })

  it('takes over an email saved elsewhere and drops the field and its entry', async () => {
    const { rerender } = render(<ProfileDetail id={ 7 } />)
    typeEmail('new@example.com')
    fireEvent.change(await screen.findByLabelText(currentPassword), { target: { value: 'current' } })

    // only the email changes: "modified" and the modification date stay as they were
    mockUser = profile('new@example.com')
    rerender(<ProfileDetail id={ 7 } />)

    await waitFor(() => { expect(screen.queryByLabelText(currentPassword)).not.toBeInTheDocument() })
    expect(emailInput()).toHaveValue('new@example.com')

    typeEmail('other@example.com')
    expect(await screen.findByLabelText(currentPassword)).toHaveValue('')
  })
})
