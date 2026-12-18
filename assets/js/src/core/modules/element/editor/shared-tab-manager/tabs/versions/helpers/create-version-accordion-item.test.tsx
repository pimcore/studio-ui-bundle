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
import { createVersionAccordionItem, type VersionWithDraft } from './create-version-accordion-item'

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

jest.mock('@Pimcore/utils/date-time', () => ({ formatDateTime: () => '' }))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => <span /> }))

jest.mock('@Pimcore/components/box/box', () => ({
  Box: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}))

jest.mock('@Pimcore/components/flex/flex', () => ({
  Flex: ({ children }: { children: React.ReactNode }) => <div data-testid="tags">{children}</div>
}))

jest.mock('@Pimcore/components/tag/tag', () => ({
  Tag: ({ children }: { children: React.ReactNode }) => <span data-testid="tag">{children}</span>
}))

jest.mock('../components/version-item/version-item', () => ({
  VersionItem: () => <div />
}))

const createVersion = (overrides: Partial<VersionWithDraft>): VersionWithDraft => ({
  id: 7,
  cid: 10,
  ctype: 'object',
  note: '',
  date: 1712823182,
  public: false,
  published: false,
  versionCount: 3,
  autosave: false,
  draft: false,
  user: { id: 2, name: 'John Doe' },
  scheduled: null,
  ...overrides
})

const renderTags = (overrides: Partial<VersionWithDraft>): string[] => {
  const item = createVersionAccordionItem({
    version: createVersion(overrides),
    detailedVersions: [],
    isComparingActive: false,
    selectVersion: jest.fn(),
    setDetailedVersions: jest.fn()
  })

  render(<>{item.extra}</>)

  return screen.queryAllByTestId('tag').map((tag) => tag.textContent ?? '')
}

describe('createVersionAccordionItem', () => {
  it('tags the published version', () => {
    expect(renderTags({ published: true })).toEqual(['version.published'])
  })

  it('tags an auto-save version', () => {
    expect(renderTags({ autosave: true })).toEqual(['version.autosaved'])
  })

  it('tags a draft version', () => {
    expect(renderTags({ draft: true })).toEqual(['version.draft'])
  })

  it('tags a scheduled draft version as scheduled and as draft', () => {
    expect(renderTags({ draft: true, scheduled: 1712909582 })).toEqual(['version.scheduled', 'version.draft'])
  })

  it('tags a scheduled older version as scheduled', () => {
    expect(renderTags({ scheduled: 1712909582 })).toEqual(['version.scheduled'])
  })

  it('shows no tag and no tag container for an older version', () => {
    expect(renderTags({})).toEqual([])
    expect(screen.queryByTestId('tags')).not.toBeInTheDocument()
  })
})
