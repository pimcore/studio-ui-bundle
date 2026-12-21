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
import { fireEvent, render, screen } from '@testing-library/react'
import { ExternalImageFooter } from './footer'

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('antd', () => ({
  Input: () => null,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{ children }</>
}))
jest.mock('@Pimcore/components/flex/flex', () => ({ Flex: ({ children }: { children: React.ReactNode }) => <div>{ children }</div> }))
jest.mock('@Pimcore/components/button-group/button-group', () => ({ ButtonGroup: ({ items }: { items: React.ReactNode[] }) => <>{ items }</> }))
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: ({ icon, onClick, disabled }: { icon: { value: string }, onClick: () => void, disabled?: boolean }) => (
    <button
      disabled={ disabled }
      onClick={ onClick }
    >{ icon.value }</button>
  )
}))
jest.mock('@Pimcore/components/tooltip/tooltip', () => ({ actionTooltipDelay: 0 }))
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/providers/field-width/use-field-width', () => ({
  useFieldWidth: () => ({ large: 400 })
}))

describe('ExternalImageFooter open action', () => {
  let openSpy: jest.SpyInstance

  beforeEach(() => {
    openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
  })

  afterEach(() => {
    openSpy.mockRestore()
  })

  it.each([
    'javascript:alert(document.domain)',
    'java\tscript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html,<script>alert(1)</script>'
  ])('does not open the unsafe URL %j', (value) => {
    render(<ExternalImageFooter
      onChange={ jest.fn() }
      value={ value }
           />)

    const open = screen.getByText('open-folder')
    expect(open).toBeDisabled()
    fireEvent.click(open)
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('opens a safe URL in a new tab', () => {
    render(<ExternalImageFooter
      onChange={ jest.fn() }
      value="https://www.example.com/image.jpg"
           />)

    fireEvent.click(screen.getByText('open-folder'))
    expect(openSpy).toHaveBeenCalledWith('https://www.example.com/image.jpg', '_blank')
  })
})
