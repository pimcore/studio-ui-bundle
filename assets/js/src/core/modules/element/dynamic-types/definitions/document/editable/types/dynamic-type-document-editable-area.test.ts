/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// The abstract base is decorated with inversify's @injectable and area-editable pulls
// in antd — neither is relevant to transformValueForApi, which is a pure function.
jest.mock('../dynamic-type-document-editable-abstract', () => ({
  DynamicTypeDocumentEditableAbstract: class DynamicTypeDocumentEditableAbstract {
    transformValue (value: unknown): unknown {
      return value
    }
  }
}))

jest.mock('../components/area-editable/area-editable', () => ({
  AreaEditable: () => null
}))

const {
  DynamicTypeDocumentEditableArea
} = jest.requireActual('./dynamic-type-document-editable-area')

describe('DynamicTypeDocumentEditableArea.transformValueForApi', () => {
  const type = new DynamicTypeDocumentEditableArea()

  it('sends the brick type configured in the template for an area that has no stored type yet', () => {
    expect(type.transformValueForApi({ type: null }, { config: { type: 'teaser' } }))
      .toEqual({ type: 'teaser' })
  })

  it('replaces a stored type with the type configured in the template', () => {
    expect(type.transformValueForApi({ type: 'text' }, { config: { type: 'teaser' } }))
      .toEqual({ type: 'teaser' })
  })

  it('sends the configured type when there is no value at all', () => {
    expect(type.transformValueForApi(undefined, { config: { type: 'teaser' } }))
      .toEqual({ type: 'teaser' })
  })

  it('keeps the stored value when no type is configured', () => {
    expect(type.transformValueForApi({ type: 'text' }, { config: {} }))
      .toEqual({ type: 'text' })
    expect(type.transformValueForApi({ type: 'text' }, {}))
      .toEqual({ type: 'text' })
    expect(type.transformValueForApi(null, {}))
      .toBeNull()
  })
})
