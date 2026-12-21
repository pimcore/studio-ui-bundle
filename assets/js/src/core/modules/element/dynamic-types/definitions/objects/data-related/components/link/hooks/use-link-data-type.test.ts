/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { renderHook } from '@testing-library/react'
import type { LinkProps, LinkValue } from '../link'
import { useLinkDataType } from './use-link-data-type'

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({ IconButton: () => null }))
jest.mock('@Pimcore/components/tooltip/tooltip', () => ({ Tooltip: () => null }))
jest.mock('@Pimcore/modules/element/hooks/use-element-helper', () => ({ useElementHelper: () => ({ openElement: jest.fn() }) }))
jest.mock('./use-link-modal', () => ({ useLinkModal: () => ({ openModal: jest.fn() }) }))

const openLinkWith = (direct: string): void => {
  const value = { linktype: 'direct', direct } as unknown as LinkValue
  const { result } = renderHook(() => useLinkDataType({ value } as unknown as LinkProps))
  result.current.openLink()
}

describe('useLinkDataType openLink', () => {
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
  ])('does not open the unsafe direct link %j', (direct) => {
    openLinkWith(direct)

    expect(openSpy).not.toHaveBeenCalled()
  })

  it('opens a safe direct link in a new tab', () => {
    openLinkWith('https://www.example.com/page')

    expect(openSpy).toHaveBeenCalledWith('https://www.example.com/page', '_blank')
  })
})
