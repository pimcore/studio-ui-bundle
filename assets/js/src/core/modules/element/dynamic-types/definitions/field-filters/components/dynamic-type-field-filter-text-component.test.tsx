/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('antd', () => ({
  Input: ({ value }: { value?: unknown }) => <span data-testid="filter-input">{JSON.stringify(value)}</span>
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { DynamicFilterProvider } from '@Pimcore/components/dynamic-filter/provider/dynamic-filter-provider'
// eslint-disable-next-line import/first
import { DynamicTypeFieldFilterTextComponent } from './dynamic-type-field-filter-text-component'

const renderText = (data: unknown, joinList?: boolean): void => {
  render(
    <DynamicFilterProvider
      config={ {} }
      data={ data }
      id="test"
      translationKey="test"
      type="test"
    >
      <DynamicTypeFieldFilterTextComponent joinList={ joinList } />
    </DynamicFilterProvider>
  )
}

describe('text field filter', () => {
  it('shows a stored list as one comma-separated string when asked to', () => {
    renderText(['2', '5'], true)

    expect(screen.getByTestId('filter-input')).toHaveTextContent('"2,5"')
  })

  it('leaves a stored value as it is otherwise', () => {
    renderText('abc')

    expect(screen.getByTestId('filter-input')).toHaveTextContent('"abc"')
  })
})
