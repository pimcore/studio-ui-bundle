/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// The SDK components are replaced by minimal stand-ins: the test only cares about the
// options the filter select receives.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, value }: { options?: Array<{ value: string, label: string, title?: string }>, value?: unknown }) => (
    <>
      <span data-testid="filter-select">{(options ?? []).map((o) => `[${o.value}=${o.label}${o.title === undefined ? '' : `|${o.title}`}]`).join('')}</span>
      {/* The option values as JSON, so a test can tell 2 from '2' - mode="multiple" matches strictly. */}
      <span data-testid="filter-select-option-values">{JSON.stringify((options ?? []).map((o) => o.value))}</span>
      <span data-testid="filter-select-value">{JSON.stringify(value)}</span>
    </>
  )
}))

jest.mock('@Pimcore/modules/element/dynamic-types/definitions/grid-cell/utils/select-options', () => ({
  // HTML labels come with a plain-text title used for searching, plain labels without one
  renderSelectOptionLabel: (key: string) => (key.includes('<') ? { label: key, title: key.replace(/<[^>]*>/g, '') } : { label: key }),
  stringifyOptionValue: (value: unknown) => (value === null || value === undefined ? undefined : String(value))
}))

jest.mock('./dynamic-type-field-filter-text-component', () => ({
  DynamicTypeFieldFilterTextComponent: ({ joinList }: { joinList?: boolean }) => (
    <span
      data-join={ String(joinList ?? false) }
      data-testid="filter-text"
    />
  )
}))

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { DynamicFilterProvider } from '@Pimcore/components/dynamic-filter/provider/dynamic-filter-provider'
// eslint-disable-next-line import/first
import { DynamicTypeFieldFilterMultiselectComponent } from './dynamic-type-field-filter-multiselect-component'

const renderFilterConfig = (config: Record<string, unknown>, data: unknown = []): void => {
  render(
    <DynamicFilterProvider
      config={ config }
      data={ data }
      id="test"
      translationKey="test"
      type="test"
    >
      <DynamicTypeFieldFilterMultiselectComponent />
    </DynamicFilterProvider>
  )
}

const renderFilter = (fieldDefinition: Record<string, unknown>): void => {
  renderFilterConfig({ fieldDefinition })
}

const options = [{ key: 'Red', value: 'red' }, { key: 'Blue', value: 'blue' }]

describe('multiselect field filter', () => {
  it('offers an empty option for a select field', () => {
    renderFilter({ fieldtype: 'select', options })

    expect(screen.getByTestId('filter-select')).toHaveTextContent('[=empty][red=Red][blue=Blue]')
  })

  it('does not offer an empty option for other field types', () => {
    renderFilter({ fieldtype: 'multiselect', options })

    expect(screen.getByTestId('filter-select')).toHaveTextContent('[red=Red][blue=Blue]')
  })

  it('does not duplicate an empty option the select field already defines', () => {
    renderFilter({ fieldtype: 'select', options: [{ key: 'None', value: '' }, ...options] })

    expect(screen.getByTestId('filter-select')).toHaveTextContent('[=None][red=Red][blue=Blue]')
  })

  it('gives the empty option a title when the options are searched by title (HTML labels)', () => {
    renderFilter({ fieldtype: 'select', options: [{ key: '<b>Red</b>', value: 'red' }] })

    expect(screen.getByTestId('filter-select')).toHaveTextContent('[=empty|empty][red=<b>Red</b>|Red]')
  })

  it('keeps the empty option without a title for plain labels', () => {
    renderFilter({ fieldtype: 'select', options })

    expect(screen.getByTestId('filter-select')).toHaveTextContent('[=empty][red=Red][blue=Blue]')
  })

  it('offers the user list under dynamic options when the column carries options', () => {
    renderFilter({ fieldtype: 'user', dynamicOptions: true, options })

    expect(screen.getByTestId('filter-select')).toHaveTextContent('[red=Red][blue=Blue]')
  })

  it.each([
    ['a user column without options', { fieldtype: 'user', dynamicOptions: true, options: [] }],
    ['a select column with options', { fieldtype: 'select', dynamicOptions: true, options }],
    ['a multiselect column with options', { fieldtype: 'multiselect', dynamicOptions: true, options }]
  ])('keeps the free-text input for %s under dynamic options', (_, fieldDefinition) => {
    renderFilter(fieldDefinition)

    expect(screen.queryByTestId('filter-select')).toBeNull()
  })

  it('asks the free-text input of a dynamic user column to show a list as one string', () => {
    renderFilter({ fieldtype: 'user', dynamicOptions: true, options: [] })

    expect(screen.getByTestId('filter-text')).toHaveAttribute('data-join', 'true')
  })

  it('does not ask the free-text input of a dynamic select column to join a list', () => {
    renderFilter({ fieldtype: 'select', dynamicOptions: true, options })

    expect(screen.getByTestId('filter-text')).toHaveAttribute('data-join', 'false')
  })

  // The request transform reads the list from the field definition only, so a list offered from
  // anywhere else would be rewritten into a free-text filter on the raw ids behind the user's back.
  it('keeps the free-text input for a user column whose options are not on the field definition', () => {
    renderFilterConfig({ fieldDefinition: { fieldtype: 'user', dynamicOptions: true }, definition: { options } })

    expect(screen.queryByTestId('filter-select')).toBeNull()
  })

  // Which control collects a user column's filter is read from backend data now, so the two can swap
  // between loads: a saved filter collected by the free-text input (or rewritten into it when the list
  // arrived empty) is read back here, and a bare string is not a selection for mode="multiple".
  it('reads a value the free-text input collected as a selection', () => {
    renderFilterConfig({ fieldDefinition: { fieldtype: 'user', dynamicOptions: true, options } }, 'red,blue')

    expect(screen.getByTestId('filter-select-value')).toHaveTextContent('["red","blue"]')
  })

  it('reads an empty free-text value as no selection', () => {
    renderFilterConfig({ fieldDefinition: { fieldtype: 'user', dynamicOptions: true, options } }, '')

    expect(screen.getByTestId('filter-select-value')).toHaveTextContent('[]')
  })

  // The entries of a stored array match the option values, which the backend may send as numbers.
  it('leaves a stored array as it is', () => {
    renderFilterConfig({ fieldDefinition: { fieldtype: 'multiselect', options: [{ key: 'Red', value: 2 }] } }, [2])

    expect(screen.getByTestId('filter-select-value')).toHaveTextContent('[2]')
    expect(screen.getByTestId('filter-select-option-values')).toHaveTextContent('[2]')
  })

  // transformFilterToApiRequest sends the ids as strings, so that is how a saved filter comes back,
  // while the column options carry the numeric user id. The select matches strictly, so a selection
  // only survives the round trip if both sides are read the same way.
  it.each([
    ['dynamic options', true],
    ['the flag false', false],
    ['no flag', undefined]
  ])('matches a saved user filter against its numeric options under %s', (_, dynamicOptions) => {
    renderFilterConfig(
      { fieldDefinition: { fieldtype: 'user', dynamicOptions, options: [{ key: 'admin', value: 2 }, { key: 'editor', value: 5 }] } },
      ['2']
    )

    expect(screen.getByTestId('filter-select-option-values')).toHaveTextContent('["2","5"]')
    expect(screen.getByTestId('filter-select-value')).toHaveTextContent('["2"]')
  })

  // The same column read back before anything was saved: the selection the user just made.
  it('keeps a numeric user selection matched against the options', () => {
    renderFilterConfig({ fieldDefinition: { fieldtype: 'user', dynamicOptions: true, options: [{ key: 'admin', value: 2 }] } }, [2])

    expect(screen.getByTestId('filter-select-option-values')).toHaveTextContent('["2"]')
    expect(screen.getByTestId('filter-select-value')).toHaveTextContent('["2"]')
  })
})
