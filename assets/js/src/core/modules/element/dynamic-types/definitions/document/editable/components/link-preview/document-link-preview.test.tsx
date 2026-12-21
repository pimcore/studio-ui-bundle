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
import type { LinkValue } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/link/link'
import { DocumentLinkPreview } from './document-link-preview'

jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/link/components/link-preview/link-preview', () => ({
  LinkPreview: () => null
}))

const linkValue = (fullPath: string): LinkValue => ({ fullPath, text: 'Click me' }) as unknown as LinkValue

describe('DocumentLinkPreview', () => {
  it.each([
    'javascript:alert(document.domain)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html,<script>alert(1)</script>'
  ])('renders no href for the unsafe link %j', (fullPath) => {
    render(<DocumentLinkPreview value={ linkValue(fullPath) } />)

    const text = screen.getByText('Click me')
    expect(text.closest('[href]')).toBeNull()
  })

  it.each([
    '/en/about',
    'about#team',
    '#top',
    'https://www.example.com/page',
    'http://www.example.com',
    'mailto:info@example.com',
    'tel:+43123456'
  ])('keeps the safe link %j', (fullPath) => {
    render(<DocumentLinkPreview value={ linkValue(fullPath) } />)

    expect(screen.getByText('Click me').closest('a')).toHaveAttribute('href', fullPath)
  })
})
