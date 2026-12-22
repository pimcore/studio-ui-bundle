/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// Regression coverage for platform-version#857: block, field collection and object brick
// items must not overwrite a child's own noteditable with the container's flag.
//
// The real ObjectComponent resolves the child's dynamic type and needs the form, the store
// and i18n. What matters here is the noteditable each container hands to its children, so a
// probe that records that prop stands in for it. The surrounding layout pieces only render
// their children.

const mockUseFieldCollection = jest.fn()
const mockUseNumberedListContext = jest.fn()
const mockUseObjectBrick = jest.fn()

jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/object-component', () => ({
  ObjectComponent: ({ name, noteditable }: { name: string, noteditable?: boolean }) => {
    const { createElement } = jest.requireActual('react')
    return createElement('div', { 'data-testid': `child-${name}`, 'data-noteditable': String(noteditable) })
  }
}))

jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/combined-field-name-provider/combined-field-name-provider', () => ({
  CombinedFieldNameProvider: ({ children }: { children: unknown }) => children
}))

jest.mock('@Pimcore/components/toolstrip/box/tool-strip-box', () => ({
  ToolStripBox: ({ children }: { children: unknown }) => children
}))

jest.mock('@Pimcore/components/toolstrip/tool-strip', () => ({
  ToolStrip: () => null
}))

jest.mock('@Pimcore/components/block/block-tool-strip', () => ({
  BlockToolStrip: () => null
}))

jest.mock('./field-collection/field-collection-tool-strip', () => ({
  FieldCollectionToolStrip: () => null
}))

jest.mock('@Pimcore/components/form/form', () => {
  const passThrough = ({ children }: { children: unknown }): unknown => children
  return { Form: { Group: passThrough, Item: passThrough } }
})

jest.mock('@sdk/components', () => ({
  Flex: ({ children }: { children: unknown }) => children
}))

jest.mock('@Pimcore/components/box/box', () => ({
  Box: ({ children }: { children: unknown }) => children
}))

jest.mock('@Pimcore/components/content/content', () => ({
  Content: () => null
}))

jest.mock('./field-collection/providers/use-field-collection', () => ({
  useFieldCollection: () => mockUseFieldCollection()
}))

jest.mock('@Pimcore/components/form/controls/numbered-list/provider/numbered-list/use-numbered-list-value', () => ({
  useNumberedListContext: () => mockUseNumberedListContext()
}))

jest.mock('./object-brick/providers/use-object-brick', () => ({
  useObjectBrick: () => mockUseObjectBrick()
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { ObjectBlockItem } from './block/object-block-item'
// eslint-disable-next-line import/first
import { FieldCollectionItem } from './field-collection/field-collection-item'
// eslint-disable-next-line import/first
import { ObjectBrickItem } from './object-brick/object-brick-item'

// The setup from the issue: one noteditable multiselect next to an editable one.
const children = [
  { name: 'tstMultiSel1', fieldtype: 'multiselect', datatype: 'data', noteditable: true },
  { name: 'tstMultiSel2', fieldtype: 'multiselect', datatype: 'data', noteditable: false }
]

const layoutDefinitions = { isLoading: false, data: { items: [{ key: 'TestType', children }] } }

const renderBlock = (noteditable: boolean): void => {
  render(
    <ObjectBlockItem
      disallowAdd={ false }
      disallowDelete={ false }
      disallowReorder={ false }
      field={ 0 }
      name="tstBlock1"
      noteditable={ noteditable }
    >
      { children as any }
    </ObjectBlockItem>
  )
}

const renderFieldCollection = (noteditable: boolean): void => {
  render(
    <FieldCollectionItem
      allowedTypes={ ['TestType'] }
      disallowAdd={ false }
      disallowDelete={ false }
      disallowReorder={ false }
      docked={ false }
      field={ 0 }
      name="tstFieldCollection"
      noteditable={ noteditable }
    />
  )
}

const renderObjectBrick = (noteditable: boolean): void => {
  render(
    <ObjectBrickItem
      name="tstObjectBrick"
      noteditable={ noteditable }
      type="TestType"
    />
  )
}

const noteditableOf = (name: string): string | null =>
  screen.getByTestId(`child-${name}`).getAttribute('data-noteditable')

describe.each([
  ['ObjectBlockItem', renderBlock],
  ['FieldCollectionItem', renderFieldCollection],
  ['ObjectBrickItem', renderObjectBrick]
])('%s', (_, renderContainer) => {
  beforeEach(() => {
    mockUseFieldCollection.mockReturnValue(layoutDefinitions)
    mockUseNumberedListContext.mockReturnValue({ operations: { getValue: () => 'TestType' } })
    mockUseObjectBrick.mockReturnValue(layoutDefinitions)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('keeps a noteditable child read-only and its sibling editable when the container is editable', () => {
    renderContainer(false)

    expect(noteditableOf('tstMultiSel1')).toBe('true')
    expect(noteditableOf('tstMultiSel2')).toBe('false')
  })

  it('makes every child read-only when the container is noteditable', () => {
    renderContainer(true)

    expect(noteditableOf('tstMultiSel1')).toBe('true')
    expect(noteditableOf('tstMultiSel2')).toBe('true')
  })
})
