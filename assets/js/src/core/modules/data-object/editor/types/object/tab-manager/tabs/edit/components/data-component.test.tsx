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
import { DataComponent, type DataComponentProps } from './data-component'

let mockFormList: { getComputedFieldName: () => Array<string | number> } | undefined
let mockGroup: { name: string } | undefined
let mockLocalizedFields: { locales: string[] } | undefined
let mockCombinedFieldName: { combinedFieldNameParent: string[], fieldPathParent: Array<string | number> } | undefined

jest.mock('@Pimcore/components/form/form', () => ({ Form: { useFormInstance: () => ({}) } }))
jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({
    hasDynamicType: () => true,
    getDynamicType: () => ({ isCollectionType: false, handleDefaultValue: () => {} })
  })
}))
jest.mock('@Pimcore/app/config/services/service-ids', () => ({ serviceIds: {} }))
jest.mock('@Pimcore/modules/app/error-boundary/error-boundary', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <>{ children }</>
}))
jest.mock('../providers/form-list-provider/use-form-list', () => ({ useFormList: () => mockFormList }))
jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/inheritance-state-provider/use-inheritance-state', () => ({
  useInheritanceState: () => undefined
}))
jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/edit-form-provider/edit-form-provider', () => ({
  useEditFormContext: () => ({ disabled: false })
}))
jest.mock('@Pimcore/components/form/group/provider/use-form-group-optional', () => ({ useFormGroupOptional: () => mockGroup }))
jest.mock('@Pimcore/components/form/localisation/localized-fields/provider/localized-fields-provider/use-localized-fields', () => ({
  useLocalizedFields: () => mockLocalizedFields
}))
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/providers/field-width/use-field-width', () => ({
  useFieldWidth: () => ({})
}))
jest.mock('../providers/combined-field-name-provider/use-combined-field-name', () => ({ useCombinedFieldName: () => mockCombinedFieldName }))
jest.mock('@Pimcore/components/form/controls/keyed-list/provider/keyed-list/use-keyed-list-optional', () => ({
  useKeyedListOptional: () => undefined
}))
jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/data-component/form-item', () => ({
  __esModule: true,
  default: ({ _props, formFieldName, technicalName, fieldPath }: { _props: Record<string, unknown>, formFieldName: unknown[], technicalName: string, fieldPath?: unknown[] }) => (
    <span
      data-combined-field-name={ String(_props.combinedFieldName) }
      data-field-path={ JSON.stringify(fieldPath) }
      data-form-field-name={ JSON.stringify(formFieldName) }
      data-passes-technical-name-on={ String('technicalName' in _props) }
      data-technical-name={ technicalName }
      data-testid="form-item"
    />
  )
}))

const renderField = (props: Partial<DataComponentProps>): HTMLElement => {
  render(
    <DataComponent
      datatype="data"
      fieldtype="input"
      name="description"
      { ...props }
    />
  )

  return screen.getByTestId('form-item')
}

describe('DataComponent', () => {
  beforeEach(() => {
    mockFormList = undefined
    mockGroup = undefined
    mockLocalizedFields = undefined
    mockCombinedFieldName = undefined
  })

  // the combined field name addresses the field definition; only the field path tells the
  // items of a field collection (or block) apart
  it('hands the item index to the field addons, but not into the combined field name', () => {
    mockCombinedFieldName = { combinedFieldNameParent: ['features', 'Color'], fieldPathParent: ['features', 2, 'Color'] }
    const item = renderField({ name: 'hue' })

    expect(item).toHaveAttribute('data-field-path', JSON.stringify(['features', 2, 'Color', 'hue']))
    expect(item).toHaveAttribute('data-combined-field-name', 'features.Color.hue')
  })

  it('uses the field name as path of a top level field', () => {
    expect(renderField({})).toHaveAttribute('data-field-path', JSON.stringify(['description']))
  })

  it('names a field in a block item by its plain key, not by its form path', () => {
    mockFormList = { getComputedFieldName: () => ['contentBlock', 0] }
    const item = renderField({})

    expect(item).toHaveAttribute('data-form-field-name', JSON.stringify(['contentBlock', 0, 'description']))
    expect(item).toHaveAttribute('data-technical-name', 'description')
  })

  it('names a localized field by its plain key, without the locale', () => {
    mockGroup = { name: 'localizedfields' }
    mockLocalizedFields = { locales: ['en'] }

    expect(renderField({})).toHaveAttribute('data-technical-name', 'description')
  })

  it('names a classification store key by its key name instead of its id', () => {
    const item = renderField({ name: 12, technicalName: 'weight' })

    expect(item).toHaveAttribute('data-form-field-name', JSON.stringify([12]))
    expect(item).toHaveAttribute('data-technical-name', 'weight')
    expect(item).toHaveAttribute('data-passes-technical-name-on', 'false')
  })

  it('addresses a classification store key as store.group.key', () => {
    mockCombinedFieldName = { combinedFieldNameParent: ['someStore', '172'], fieldPathParent: ['someStore', '172'] }

    expect(renderField({ name: 5102 })).toHaveAttribute('data-combined-field-name', 'someStore.172.5102')
  })

  it('keeps the key id for a wrapped delegate mounted under a form name of its own', () => {
    mockCombinedFieldName = { combinedFieldNameParent: ['someStore', '172'], fieldPathParent: ['someStore', '172'] }

    const item = renderField({ name: 'v', combinedFieldName: 'someStore.172.5102' })

    // the entry is bound to `v`, but the backend field it addresses is still the key
    expect(item).toHaveAttribute('data-form-field-name', JSON.stringify(['v']))
    expect(item).toHaveAttribute('data-combined-field-name', 'someStore.172.5102')
  })

  // the key that wraps the delegate is the field and carries the addons; the delegate is only its input
  it('renders no field addons for a wrapped delegate', () => {
    mockCombinedFieldName = { combinedFieldNameParent: ['someStore', '172'], fieldPathParent: ['someStore', 172] }

    expect(renderField({ name: 'v', combinedFieldName: 'someStore.172.5102' })).not.toHaveAttribute('data-field-path')
  })
})
