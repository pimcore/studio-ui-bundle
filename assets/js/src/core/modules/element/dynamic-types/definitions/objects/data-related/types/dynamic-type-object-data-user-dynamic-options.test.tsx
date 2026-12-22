/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import type React from 'react'
import { act, render } from '@testing-library/react'

const selectProps: Array<Record<string, any>> = []
const fetchOptions = jest.fn()
const translate = jest.fn((key: string) => key)
let fetchedOptions: Array<{ label: string, value: string }> | undefined

jest.mock('../dynamic-type-object-data-abstract', () => ({
  DynamicTypeObjectDataAbstract: class DynamicTypeObjectDataAbstract {
    isAllowedInBatchEditForField (): boolean {
      return true
    }
  }
}))

jest.mock('@Pimcore/components/select/select', () => ({
  Select: (props: Record<string, any>) => {
    selectProps.push(props)
    return null
  }
}))

jest.mock('@Pimcore/app/i18n', () => ({ __esModule: true, default: { t: (key: string) => translate(key) } }))

jest.mock('@Pimcore/app/depency-injection', () => ({ container: { get: () => ({}) } }))

jest.mock('@Pimcore/modules/element/hooks/use-element-context', () => ({
  useOptionalElementContext: () => (withoutContexts ? null : { id: 7, elementType: 'data-object' })
}))

jest.mock('@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/edit-form-provider/edit-form-provider', () => ({
  useEditFormContextOptional: () => (withoutContexts ? undefined : { getModifiedDataObjectAttributes: () => ({ changed: 1 }) })
}))

jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/hooks/use-dynamic-select-options', () => ({
  useDynamicSelectOptions: (...args: unknown[]) => {
    hookArguments.push(args)
    return { options: fetchedOptions, isLoading: false, fetchOptions }
  },
  useGridDynamicSelectOptions: () => undefined,
  usePageDynamicSelectOptions: () => undefined
}))

const hookArguments: unknown[][] = []
let withoutContexts = false

const { DynamicTypeObjectDataUser } = jest.requireActual('./dynamic-type-object-data-user')

const userProps = {
  name: 'pimcoreUser',
  combinedFieldName: 'pimcoreUser',
  title: 'Pimcore User',
  dynamicOptions: true,
  defaultFieldWidth: { medium: 300 },
  options: [
    { key: 'admin (Ada Admin)', value: 2 },
    { key: 'editor', value: 5 }
  ]
}

const renderControl = (value: unknown): void => {
  render(new DynamicTypeObjectDataUser().getObjectDataComponent({ ...userProps, value }) as React.ReactElement)
}

const lastProps = (): Record<string, any> => selectProps[selectProps.length - 1]

describe('DynamicTypeObjectDataUser with dynamic options', () => {
  beforeEach(() => {
    selectProps.length = 0
    fetchOptions.mockClear()
    translate.mockClear()
    fetchedOptions = undefined
    withoutContexts = false
    hookArguments.length = 0
  })

  it('requests nothing on mount and one list, with the modified attributes, on opening the dropdown', () => {
    renderControl(5)

    expect(fetchOptions).not.toHaveBeenCalled()

    act(() => { lastProps().onDropdownVisibleChange(true) })

    expect(fetchOptions).toHaveBeenCalledTimes(1)
    expect(fetchOptions).toHaveBeenCalledWith({ changed: 1 }, { containerType: 'object', fieldname: 'pimcoreUser' })
  })

  it.each([
    [5, 'editor'],
    ['2', 'admin (Ada Admin)']
  ])('shows the name of the stored user %p before any list has arrived', (value, label) => {
    renderControl(value)

    expect(lastProps().options).toHaveLength(1)
    expect(lastProps().options[0].label).toBe(label)
    expect(translate).toHaveBeenCalledTimes(1)
  })

  it('shows the fetched list instead of the layout options', () => {
    fetchedOptions = [{ label: 'fresh', value: '9' }]
    renderControl(5)

    expect(lastProps().options).toEqual(fetchedOptions)
  })

  it('is not offered in batch edit with dynamic options, and is without', () => {
    const userType = new DynamicTypeObjectDataUser()

    expect(userType.isAllowedInBatchEditForField({ dynamicOptions: true })).toBe(false)
    expect(userType.isAllowedInBatchEditForField({ dynamicOptions: false })).toBe(true)
    expect(userType.isAllowedInBatchEditForField({})).toBe(true)
    expect(userType.isAllowedInBatchEditForField(undefined)).toBe(true)
  })

  it('keeps the seeded name when the provider answers with no options', () => {
    fetchedOptions = []
    renderControl(5)

    expect(lastProps().options).toEqual([{ label: 'editor', value: '5' }])
  })

  it('renders without an element or edit-form context, seeds the value and requests nothing', () => {
    withoutContexts = true
    renderControl(5)

    expect(lastProps().options).toEqual([{ label: 'editor', value: '5' }])

    act(() => { lastProps().onDropdownVisibleChange(true) })

    // The hook only requests for a defined object id, which is absent without a context.
    expect(hookArguments.every(args => args[0] === undefined)).toBe(true)
  })
})
