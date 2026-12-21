/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isSafeUrl } from './safe-url'

describe('isSafeUrl', () => {
  it.each([null, undefined])('rejects a missing URL (%s)', (url) => {
    expect(isSafeUrl(url)).toBe(false)
  })

  it.each([
    'javascript:alert(document.domain)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    '\u0000javascript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html,<script>alert(1)</script>'
  ])('rejects %j', (url) => {
    expect(isSafeUrl(url)).toBe(false)
  })

  it.each([
    '/en/about',
    'about#team',
    '#top',
    'https://www.example.com/page',
    'http://www.example.com',
    '//cdn.example.com/file.pdf',
    'mailto:info@example.com',
    'tel:+43123456',
    'javascript-guide.html'
  ])('accepts %j', (url) => {
    expect(isSafeUrl(url)).toBe(true)
  })
})
