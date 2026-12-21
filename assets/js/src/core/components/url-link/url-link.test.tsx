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
import { render, screen } from '@testing-library/react'
import { UrlLink } from './url-link'

jest.mock('@sdk/components', () => ({ Box: ({ children }: { children: React.ReactNode }) => <div>{ children }</div> }))

describe('UrlLink', () => {
  it.each([
    'javascript:alert(document.domain)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>'
  ])('renders no href for the unsafe URL %j', (value) => {
    render(<UrlLink
      text="Link"
      value={ value }
           />)

    expect(screen.getByText('Link').closest('[href]')).toBeNull()
  })

  it('keeps a safe URL', () => {
    render(<UrlLink
      text="Link"
      value="https://www.example.com"
           />)

    expect(screen.getByText('Link').closest('a')).toHaveAttribute('href', 'https://www.example.com')
  })
})
