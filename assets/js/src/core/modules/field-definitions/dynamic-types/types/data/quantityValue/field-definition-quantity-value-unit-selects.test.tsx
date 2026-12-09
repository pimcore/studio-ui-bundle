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

// The real @sdk/components barrel transitively imports antd-style (untranspiled
// ESM), which jest cannot load. The stand-ins keep the props asserted on here:
// Select serialises optionFilterProp and showSearch.
jest.mock('@sdk/components', () => ({
  Form: {
    Item: ({ children }: any) => <div>{children}</div>
  },
  FormKit: {
    Panel: ({ children }: any) => <div>{children}</div>
  },
  Input: () => null,
  InputNumber: () => null,
  Switch: () => null,
  Select: ({ optionFilterProp, showSearch }: any) => (
    <span
      data-filter-prop={ optionFilterProp }
      data-search={ String(showSearch) }
      data-testid='select'
    />
  )
}))

jest.mock('@Pimcore/modules/data-object/hooks/use-quantity-value-units', () => ({
  useQuantityValueUnits: () => ({ getSelectOptions: () => [] })
}))

jest.mock('@Pimcore/modules/field-definitions/dynamic-types/components/field-definition-decimal-settings/field-definition-decimal-settings', () => ({
  FieldDefinitionDecimalSettings: () => null
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

const { FieldDefinitionQuantityValueFormFields } = jest.requireActual('./field-definition-quantity-value-form-fields')
const { FieldDefinitionQuantityValueRangeFormFields } = jest.requireActual('../quantityValueRange/field-definition-quantity-value-range-form-fields')
const { FieldDefinitionInputQuantityValueFormFields } = jest.requireActual('../inputQuantityValue/field-defintion-input-quantity-value-form-fields')

describe('quantity value field definition unit selects', () => {
  it.each([
    ['quantity value', FieldDefinitionQuantityValueFormFields],
    ['quantity value range', FieldDefinitionQuantityValueRangeFormFields],
    ['input quantity value', FieldDefinitionInputQuantityValueFormFields]
  ])('%s searches the displayed abbreviation (label), not the unit id', (_name, Component) => {
    render(<Component context={ { area: ['class-definition'], path: [], fieldDefinitions: {} } } />)

    const selects = screen.getAllByTestId('select')

    // default unit and valid units
    expect(selects).toHaveLength(2)
    selects.forEach((select) => {
      expect(select.getAttribute('data-search')).toBe('true')
      expect(select.getAttribute('data-filter-prop')).toBe('label')
    })
  })
})
