/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * A classification store row picked across groups reads its key in several of them, and which of
 * them have to match is the row's own setting. All such rows carry the column's key as their id and
 * the anchor group the picker listed the key under, so the panel tells them apart by their scope -
 * without it "this group", "any group" and "all groups" are one row, and typing in any of them
 * would write into whichever came first.
 */

// Wired to the row's own onChange, which is what the identity decides between.
jest.mock('../dynamic-filter/dynamic-filter', () => ({
  DynamicFilter: ({ translationKey, onChange }: { translationKey: string, onChange: (data: unknown) => void }) => (
    <input
      aria-label={ translationKey }
      onChange={ (event) => { onChange(event.target.value) } }
    />
  )
}))

jest.mock('../stack-list/stack-list', () => ({
  StackList: ({ items }: { items: Array<{ key: string, body: React.ReactNode }> }) => (
    <div>
      {items.map((item) => (
        <div
          data-testid="row"
          key={ item.key }
        >
          {item.body}
        </div>
      ))}
    </div>
  )
}))

jest.mock('../select/select', () => ({
  Select: ({ options, value, onChange, 'aria-label': ariaLabel }: {
    options: Array<{ value: string, label: string, disabled?: boolean }>
    value: string
    onChange: (value: string) => void
    'aria-label': string
  }) => (
    <select
      aria-label={ ariaLabel }
      onChange={ (event) => { onChange(event.target.value) } }
      value={ value }
    >
      {options.map((option) => (
        <option
          disabled={ option.disabled }
          key={ option.value }
          value={ option.value }
        >{option.label}</option>
      ))}
    </select>
  )
}))

jest.mock('../flex/flex', () => ({ Flex: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))
jest.mock('../icon-button/icon-button', () => ({ IconButton: () => null }))
jest.mock('../tag/tag', () => ({ Tag: () => null }))
jest.mock('../tooltip/tooltip', () => ({ Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
jest.mock('@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control', () => ({
  PermissionBasedLanguageSelectionControl: () => null
}))

// no filter type resolves, so the operator selector stays out of the way of the scope selector
jest.mock('@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver', () => ({
  useDynamicTypeResolver: () => ({ getType: () => null })
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { fireEvent, render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { type IDynamicFilter } from '../dynamic-filter/provider/dynamic-filter-provider'
// eslint-disable-next-line import/first
import { FieldFilters } from './field-filters'

const STORE_TYPE = 'dataobject.classificationstore'
const SCOPE_LABEL = 'classification-store.filter.group-scope.label'
const ANY_GROUP = 'classification-store.filter.group-scope.any'
const ALL_GROUPS = 'classification-store.filter.group-scope.all'
const ALREADY_ADDED = 'classification-store.filter.group-scope.already-added'
const PER_GROUP_TITLE = 'Dimensions - Length'

const disabledValues = (select: HTMLSelectElement): string[] =>
  Array.from(select.options).filter((option) => option.disabled).map((option) => option.value)

const row = (translationKey: string, config: Record<string, unknown>): IDynamicFilter => ({
  id: 'technicalAttributes',
  translationKey,
  type: STORE_TYPE,
  frontendType: 'input',
  data: undefined,
  config: {
    keyId: 9,
    groupId: 7,
    variant: null,
    groupTitle: 'Dimensions',
    groupTitleTranslated: true,
    fieldDefinition: { title: 'Length', fieldtype: 'input' },
    translationKey,
    ...config
  }
})

const perGroup = row(PER_GROUP_TITLE, {})
const anyGroup = row(`Length (${ANY_GROUP})`, { groupScope: 'any' })
const allGroups = row(`Length (${ALL_GROUPS})`, { groupScope: 'all' })

const renderRows = (data: IDynamicFilter[]): jest.Mock => {
  const onChange = jest.fn()

  render(
    <FieldFilters
      data={ data }
      onChange={ onChange }
    />
  )

  return onChange
}

describe('FieldFilters with a classification store key read across its groups', () => {
  describe('the group scope selector', () => {
    it('is offered on a scoped row and shows the scope the row holds', () => {
      renderRows([anyGroup])

      expect(screen.getByLabelText<HTMLSelectElement>(SCOPE_LABEL).value).toBe('any')
    })

    it('offers any group and all groups, in that order', () => {
      renderRows([anyGroup])

      expect(Array.from(screen.getByLabelText<HTMLSelectElement>(SCOPE_LABEL).options).map((option) => option.value))
        .toEqual(['any', 'all'])
    })

    // a row on one group has no scope to choose: it reads the group its configuration names
    it('is not offered on a per-group row', () => {
      renderRows([perGroup])

      expect(screen.queryByLabelText(SCOPE_LABEL)).toBeNull()
    })

    // the whole point of the selector: no delete-and-re-add to change the question being asked
    it('switches the row in place, keeping what was already entered', () => {
      const onChange = renderRows([anyGroup])

      fireEvent.change(screen.getByLabelText(`Length (${ANY_GROUP})`), { target: { value: '80' } })
      fireEvent.change(screen.getByLabelText(SCOPE_LABEL), { target: { value: 'all' } })

      expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({
        data: '80',
        config: expect.objectContaining({ groupScope: 'all', keyId: 9, groupId: 7 })
      })])
    })

    it('renames the row to the scope it switched to, in the name shown and in the one stored', () => {
      const onChange = renderRows([anyGroup])

      fireEvent.change(screen.getByLabelText(SCOPE_LABEL), { target: { value: 'all' } })

      const [switched] = onChange.mock.calls[0][0]

      expect(switched.translationKey).toBe(`Length (${ALL_GROUPS})`)
      // the stored name is what a reloaded filter is restored from, so the two must not drift apart
      expect(switched.config.translationKey).toBe(switched.translationKey)
    })
  })

  describe('three rows of one key', () => {
    it('shows the per-group, the any-group and the all-groups row side by side', () => {
      renderRows([perGroup, anyGroup, allGroups])

      expect(screen.getAllByTestId('row')).toHaveLength(3)
      expect(screen.getAllByLabelText(SCOPE_LABEL)).toHaveLength(2)
    })

    it('writes a value into the row it was typed in, and into no other', () => {
      const onChange = renderRows([perGroup, anyGroup, allGroups])

      fireEvent.change(screen.getByLabelText(`Length (${ALL_GROUPS})`), { target: { value: '80' } })

      expect(onChange).toHaveBeenCalledWith([
        expect.objectContaining({ translationKey: PER_GROUP_TITLE, data: undefined }),
        expect.objectContaining({ translationKey: `Length (${ANY_GROUP})`, data: undefined }),
        expect.objectContaining({ translationKey: `Length (${ALL_GROUPS})`, data: '80' })
      ])
    })

    it('switches the scope of the row it was asked on, and of no other', () => {
      const onChange = renderRows([perGroup, anyGroup])

      // the per-group row has no selector, so this is the any row's
      fireEvent.change(screen.getByLabelText(SCOPE_LABEL), { target: { value: 'all' } })

      expect(onChange.mock.calls[0][0].map((filter: IDynamicFilter) => filter.config?.groupScope))
        .toEqual([undefined, 'all'])
    })

    /**
     * Switching onto a scope a sibling already holds would merge the two into one identity - the
     * collision the scope is in the identity to prevent, arriving through the selector instead of
     * the picker. The scope already taken is therefore not offered as a destination.
     */
    it('cannot be switched onto a scope a sibling row already holds', () => {
      renderRows([anyGroup, allGroups])

      const [onAnyRow, onAllRow] = screen.getAllByLabelText<HTMLSelectElement>(SCOPE_LABEL)

      expect(disabledValues(onAnyRow)).toEqual(['all'])
      expect(disabledValues(onAllRow)).toEqual(['any'])
    })

    // a greyed-out option that says nothing leaves the user with no way to know why, or that the
    // row they wanted is already further down the list
    it('says in the disabled option why it cannot be picked, and says nothing on the others', () => {
      renderRows([anyGroup, allGroups])

      const [onAnyRow] = screen.getAllByLabelText<HTMLSelectElement>(SCOPE_LABEL)
      const labelOf = (value: string): string =>
        Array.from(onAnyRow.options).find((option) => option.value === value)?.text ?? ''

      expect(labelOf('all')).toBe(`${ALL_GROUPS} – ${ALREADY_ADDED}`)
      expect(labelOf('any')).toBe(ANY_GROUP)
    })

    // a sibling on another key, group or variant is a different row and takes nothing away
    it('offers both scopes where the only other scoped row is of another key', () => {
      renderRows([anyGroup, row(`Width (${ALL_GROUPS})`, { keyId: 12, groupScope: 'all' })])

      const [onAnyRow] = screen.getAllByLabelText<HTMLSelectElement>(SCOPE_LABEL)

      expect(disabledValues(onAnyRow)).toEqual([])
      expect(Array.from(onAnyRow.options).map((option) => option.text)).toEqual([ANY_GROUP, ALL_GROUPS])
    })

    // a filter set that somehow arrived holding two rows of one scope must still render a selector
    // that shows what its row reads, rather than one with its own value greyed out
    it('keeps the row its own scope even where a sibling holds that scope too', () => {
      // Two rows of one scope share a list key, which React warns about. The warning belongs to
      // this deliberately malformed input, not to what is being asserted.
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

      try {
        renderRows([anyGroup, { ...anyGroup }, allGroups])

        const [onFirstAnyRow] = screen.getAllByLabelText<HTMLSelectElement>(SCOPE_LABEL)

        expect(onFirstAnyRow.value).toBe('any')
        expect(disabledValues(onFirstAnyRow)).toEqual(['all'])
      } finally {
        consoleError.mockRestore()
      }
    })
  })
})
