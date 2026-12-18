/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isKeyTooltipTranslated } from './key-tooltip'

describe('isKeyTooltipTranslated', () => {
  it('reads an explicit true as the only translated case', () => {
    expect(isKeyTooltipTranslated({ tooltipTranslated: true })).toBe(true)
  })

  it.each([
    ['the member says false', { tooltipTranslated: false }],
    ['the member is null', { tooltipTranslated: null }],
    ['a backend that does not publish the member', { id: 7, name: 'height' }]
  ])('keeps the shared translations in play when %s', (_case, key) => {
    expect(isKeyTooltipTranslated(key)).toBe(false)
  })
})
