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
import { render } from '@testing-library/react'
import { type BatchEdit } from './batch-edit-provider'
import { BatchEditListContainer, getFormPath } from './batch-edit-list-container'

// the rows under test are the items the stack list is handed, so the mock renders their tags
jest.mock('@Pimcore/components/stack-list/stack-list', () => ({
  StackList: ({ items }: any) => <ul>{items.map((item: any) => <li key={ item.key }>{item.children}</li>)}</ul>
}))
jest.mock('antd', () => ({ Tag: ({ children }: any) => <span>{children}</span> }))
jest.mock('i18next', () => ({ t: (key: string) => `t(${key})` }))
jest.mock('@Pimcore/components/button-group/button-group', () => ({ ButtonGroup: () => null }))
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({ IconButton: () => null }))
jest.mock('@Pimcore/components/no-content/no-content', () => ({ NoContent: () => null }))
jest.mock('@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control', () => ({ PermissionBasedLanguageSelectionControl: () => null }))
jest.mock('@Pimcore/components/form/form', () => ({ Form: { useFormInstance: () => ({}) } }))
jest.mock('./hooks/use-batch-edit', () => ({ useBatchEdit: () => ({ batchEdits: mockBatchEdits, removeBatchEdit: jest.fn(), updateLocale: jest.fn() }) }))
jest.mock('./default-batch-edit', () => ({ DefaultBatchEdit: () => null }))

let mockBatchEdits: BatchEdit[] = []

const GROUP_TITLE = 'Dimensions'
const KEY_TITLE = 'Bauhöhe'

const csEdit = (variant?: string, config: Record<string, unknown> = {}): BatchEdit => ({
  locale: null,
  key: 'attributes',
  type: 'dataobject.classificationstore',
  group: [],
  sortable: false,
  editable: true,
  localizable: true,
  config: { keyId: 12, groupId: 3, ...(variant === undefined ? {} : { variant }), ...config }
})

const keyEdit = (config: Record<string, unknown>, variant?: string): BatchEdit =>
  csEdit(variant, { fieldDefinition: { name: 'height', title: KEY_TITLE }, ...config })

const tagsOf = (batchEdits: BatchEdit[]): string[] => {
  mockBatchEdits = batchEdits
  const { container, unmount } = render(<BatchEditListContainer />)
  const tags = Array.from(container.querySelectorAll('li')).map((item) => item.textContent ?? '')
  unmount()

  return tags
}

describe('getFormPath for a classification store batch edit', () => {
  it('ends in <keyId>#<variant> for a variant row', () => {
    expect(getFormPath(csEdit('Imperial'), 'de')).toEqual(['attributes', '3', 'de', '12#Imperial'])
  })

  it('ends in the bare key id for the default slot, as before', () => {
    expect(getFormPath(csEdit(), null)).toEqual(['attributes', '3', 'default', '12'])
  })
})

// AC5: the row's tag shows the group title in front of the key title, the variant suffix last
describe('the tag of a classification store batch edit row', () => {
  it('shows the group title in front of the key title', () => {
    expect(tagsOf([keyEdit({ groupTitle: GROUP_TITLE, groupTitleTranslated: true })]))
      .toEqual([`${GROUP_TITLE} - t(${KEY_TITLE})`])
  })

  it('keeps the variant suffix behind the key title', () => {
    const edit = keyEdit({
      groupTitle: GROUP_TITLE,
      groupTitleTranslated: true,
      fieldDefinition: { name: 'height', title: KEY_TITLE, fieldtype: 'multiValue', variants: [{ name: 'Imperial', label: 'Imperial' }] }
    }, 'Imperial')

    expect(tagsOf([edit])).toEqual([`${GROUP_TITLE} - t(${KEY_TITLE}) (Imperial)`])
  })

  it('translates a group title that no label row supplied', () => {
    expect(tagsOf([keyEdit({ groupTitle: 'dimensions', groupTitleTranslated: false })]))
      .toEqual([`t(dimensions) - t(${KEY_TITLE})`])
  })

  // AC10: a group that resolved no title leaves the tag exactly as it reads today
  it('shows the key title alone where the group resolved no title', () => {
    expect(tagsOf([keyEdit({ groupTitle: null, groupTitleTranslated: false })])).toEqual([`t(${KEY_TITLE})`])
    expect(tagsOf([keyEdit({})])).toEqual([`t(${KEY_TITLE})`])
  })

  // a row of any other field carries no group title, so its tag is composed as it was
  it('leaves the tag of a row that is not a classification store key untouched', () => {
    const plain: BatchEdit = { ...csEdit(), type: 'dataobject.adapter', config: { fieldDefinition: { title: 'Article number' } } }

    expect(tagsOf([plain])).toEqual(['t(Article number)'])
  })
})
