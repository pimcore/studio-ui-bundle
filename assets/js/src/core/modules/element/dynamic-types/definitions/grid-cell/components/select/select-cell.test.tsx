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
import { fireEvent, screen } from '@testing-library/react'
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'
import { SelectCell, type SelectCellConfig } from './select-cell'

// The app i18n instance boots the whole redux store (and with it the SDK barrel); the option
// helpers only need its `t`.
jest.mock('@Pimcore/app/i18n', () => ({
  __esModule: true,
  default: { t: (key: string) => key }
}))

// antd's Select renders its options into a virtual-list popup; a native select keeps the
// contract the cell relies on (options, value, onChange, onBlur, allowClear) observable.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, value, onChange, onBlur, allowClear, open }: {
    options: Array<{ label: React.ReactNode, value: string }>
    value?: string
    onChange: (value: string | undefined) => void
    onBlur: () => void
    allowClear: boolean
    open: boolean
  }) => (
    <select
      data-allow-clear={ String(allowClear) }
      data-open={ String(open) }
      onBlur={ onBlur }
      onChange={ (event) => { onChange(event.target.value === '' ? undefined : event.target.value) } }
      value={ value ?? '' }
    >
      <option value="" />
      {options.map((option) => (
        <option
          key={ option.value }
          value={ option.value }
        >{option.label}</option>
      ))}
    </select>
  )
}))

const renderSelectCell = (value: unknown, config: SelectCellConfig | undefined, editMode = false, extra: { onUpdateCellData?: jest.Mock, meta?: Record<string, unknown>, rowOriginal?: Record<string, unknown> } = {}): ReturnType<typeof renderGridCell> =>
  renderGridCell(
    <SelectCell { ...buildGridCellProps({
      value,
      meta: { config, ...extra.meta },
      rowOriginal: extra.rowOriginal,
      onUpdateCellData: extra.onUpdateCellData
    }) }
    />,
    { editMode }
  )

describe('SelectCell', () => {
  describe('display mode', () => {
    it('shows the label of the selected option', () => {
      renderSelectCell('de', { options: [{ value: 'en', label: 'English' }, { value: 'de', label: 'German' }] })

      expect(screen.getByText('German')).toBeInTheDocument()
    })

    it('prefers the display value of an option over its label', () => {
      renderSelectCell('de', { options: [{ value: 'de', label: 'German', displayValue: 'DE' }] })

      expect(screen.getByText('DE')).toBeInTheDocument()
    })

    it('turns plain string options into value/label pairs', () => {
      renderSelectCell('red', { options: ['red', 'green'] })

      expect(screen.getByText('red')).toBeInTheDocument()
    })

    it('matches numeric values against string option values', () => {
      renderSelectCell(2, { options: [{ value: '1', label: 'one' }, { value: '2', label: 'two' }] })

      expect(screen.getByText('two')).toBeInTheDocument()
    })

    it('falls back to the raw value when no option matches', () => {
      renderSelectCell('unknown', { options: ['red'] })

      expect(screen.getByText('unknown')).toBeInTheDocument()
    })

    it('renders the raw value without any select config', () => {
      renderSelectCell('plain', undefined)

      expect(screen.getByText('plain')).toBeInTheDocument()
    })
  })

  describe('options hook', () => {
    it('shows a spinner while the hook loads', () => {
      renderSelectCell('a', { useOptionsHook: () => ({ isLoading: true, options: [] }) })

      expect(screen.getByRole('img', { name: 'loading' })).toBeInTheDocument()
      expect(screen.queryByText('a')).not.toBeInTheDocument()
    })

    it('uses the options of the hook once loaded', () => {
      renderSelectCell('a', {
        options: [{ value: 'a', label: 'static' }],
        useOptionsHook: () => ({ isLoading: false, options: [{ value: 'a', label: 'dynamic' }] })
      })

      expect(screen.getByText('dynamic')).toBeInTheDocument()
    })

    it('falls back to the static options when the hook yields none', () => {
      renderSelectCell('a', {
        options: [{ value: 'a', label: 'static' }],
        useOptionsHook: () => ({ isLoading: false, options: [] })
      })

      expect(screen.getByText('static')).toBeInTheDocument()
    })

    it('asks the hook for the configured field of this row, enabled only while editing', () => {
      const useOptionsHook = jest.fn(() => ({ isLoading: false, options: [] }))
      renderSelectCell('a', { fieldName: 'color', useOptionsHook }, false, { rowOriginal: { id: 17 } })

      expect(useOptionsHook).toHaveBeenLastCalledWith('color', { objectId: 17, enabled: false })
    })

    it('falls back to the column key as field name', () => {
      const useOptionsHook = jest.fn(() => ({ isLoading: false, options: [] }))
      renderSelectCell('a', { useOptionsHook }, true, { meta: { columnKey: 'size' } })

      expect(useOptionsHook).toHaveBeenLastCalledWith('size', expect.objectContaining({ enabled: true }))
    })
  })

  describe('edit mode', () => {
    const config: SelectCellConfig = { options: [{ value: 'en', label: 'English' }, { value: 'de', label: 'German' }] }

    it('opens the select on the current value', () => {
      renderSelectCell('de', config, true)

      expect(screen.getByRole('combobox')).toHaveValue('de')
      expect(screen.getByRole('combobox')).toHaveAttribute('data-open', 'true')
      expect(screen.getByRole('combobox')).toHaveAttribute('data-allow-clear', 'false')
    })

    it('saves the chosen option and leaves edit mode', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderSelectCell('de', config, true, { onUpdateCellData })

      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'en' } })

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 'en' }))
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('saves null when a clearable select is cleared', () => {
      const onUpdateCellData = jest.fn()
      renderSelectCell('de', { ...config, allowClear: true }, true, { onUpdateCellData })

      expect(screen.getByRole('combobox')).toHaveAttribute('data-allow-clear', 'true')
      fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } })

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: null }))
    })

    it('leaves edit mode on blur without saving', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderSelectCell('de', config, true, { onUpdateCellData })

      fireEvent.blur(screen.getByRole('combobox'))

      expect(onUpdateCellData).not.toHaveBeenCalled()
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })
  })
})
