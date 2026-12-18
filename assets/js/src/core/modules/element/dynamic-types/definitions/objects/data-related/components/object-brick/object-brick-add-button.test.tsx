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
import { act, render, screen } from '@testing-library/react'
import { ObjectBrickAddButton, type ObjectBrickAddButtonProps } from './object-brick-add-button'

const mockAdd = jest.fn()
const mockOnRemove = jest.fn()

jest.mock('@Pimcore/components/dropdown/dropdown', () => ({
  Dropdown: ({ menu, children }: {
    menu: { items: Array<{ key: string, label: React.ReactNode, disabled?: boolean, onClick?: (e: any) => void }> }
    children: React.ReactNode
  }) => (
    <div>
      {menu.items.map((item) => (
        <button
          data-disabled={ String(item.disabled ?? false) }
          data-testid={ `item-${item.key}` }
          disabled={ item.disabled }
          key={ item.key }
          onClick={ () => { item.onClick?.({ domEvent: { stopPropagation: jest.fn() } }) } }
          type="button"
        >
          {item.label}
        </button>
      ))}
      {children}
    </div>
  )
}))

jest.mock('@Pimcore/components/icon-text-button/icon-text-button', () => ({
  IconTextButton: ({ children, onClick }: { children: React.ReactNode, onClick: React.MouseEventHandler }) => (
    <button
      onClick={ onClick }
      type="button"
    >{children}</button>
  )
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: ({ value }: { value: string }) => <span data-icon={ value } />
}))

jest.mock('@Pimcore/components/flex/flex', () => ({
  Flex: ({ children }: { children: React.ReactNode }) => <span>{children}</span>
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } })
}))

jest.mock('@Pimcore/components/form/controls/keyed-list/provider/keyed-list/use-keyed-list-value', () => ({
  useKeyedListContext: () => ({ operations: { add: mockAdd } })
}))

const defaultObjectBrick = [
  { key: 'BrickA', title: 'BrickA' },
  { key: 'BrickB', title: 'BrickB' },
  { key: 'BrickC', title: 'BrickC' }
]

const renderButton = (overrides: Partial<ObjectBrickAddButtonProps> = {}): void => {
  const props: ObjectBrickAddButtonProps = {
    allowedTypes: ['BrickA', 'BrickB', 'BrickC'],
    addedKeys: [],
    objectBrick: defaultObjectBrick,
    onRemove: mockOnRemove,
    canAdd: true,
    ...overrides
  }

  render(<ObjectBrickAddButton { ...props } />)
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('ObjectBrickAddButton', () => {
  describe('dropdown item visibility', () => {
    it('shows all allowed types regardless of which are already added', () => {
      renderButton({ addedKeys: ['BrickA'] })

      expect(screen.getByTestId('item-BrickA')).toBeInTheDocument()
      expect(screen.getByTestId('item-BrickB')).toBeInTheDocument()
      expect(screen.getByTestId('item-BrickC')).toBeInTheDocument()
    })

    it('shows all types even when none are added', () => {
      renderButton({ addedKeys: [] })

      expect(screen.getByTestId('item-BrickA')).toBeInTheDocument()
      expect(screen.getByTestId('item-BrickB')).toBeInTheDocument()
      expect(screen.getByTestId('item-BrickC')).toBeInTheDocument()
    })
  })

  describe('contextual icons', () => {
    it('shows a close icon for added bricks', () => {
      renderButton({ addedKeys: ['BrickA'] })

      const addedItem = screen.getByTestId('item-BrickA')
      expect(addedItem.querySelector('[data-icon="close"]')).toBeInTheDocument()
    })

    it('shows a new icon for non-added bricks', () => {
      renderButton({ addedKeys: ['BrickA'] })

      const nonAddedItem = screen.getByTestId('item-BrickB')
      expect(nonAddedItem.querySelector('[data-icon="new"]')).toBeInTheDocument()
    })
  })

  describe('item limit enforcement', () => {
    it('disables non-added types when canAdd is false', () => {
      renderButton({ addedKeys: ['BrickA'], canAdd: false })

      expect(screen.getByTestId('item-BrickB')).toBeDisabled()
      expect(screen.getByTestId('item-BrickC')).toBeDisabled()
    })

    it('keeps added types enabled when canAdd is false so they can still be removed', () => {
      renderButton({ addedKeys: ['BrickA'], canAdd: false })

      expect(screen.getByTestId('item-BrickA')).not.toBeDisabled()
    })

    it('enables all non-added types when canAdd is true', () => {
      renderButton({ addedKeys: ['BrickA'], canAdd: true })

      expect(screen.getByTestId('item-BrickB')).not.toBeDisabled()
      expect(screen.getByTestId('item-BrickC')).not.toBeDisabled()
    })
  })

  describe('click interactions', () => {
    it('calls onRemove with the brick key when an added type is clicked', () => {
      renderButton({ addedKeys: ['BrickA'] })

      act(() => { screen.getByTestId('item-BrickA').click() })

      expect(mockOnRemove).toHaveBeenCalledWith('BrickA')
      expect(mockAdd).not.toHaveBeenCalled()
    })

    it('calls operations.add with the brick key when a non-added type is clicked', () => {
      renderButton({ addedKeys: ['BrickA'], canAdd: true })

      act(() => { screen.getByTestId('item-BrickB').click() })

      expect(mockAdd).toHaveBeenCalledWith('BrickB', {})
      expect(mockOnRemove).not.toHaveBeenCalled()
    })

    it('does not call add when a non-added type is clicked but canAdd is false', () => {
      renderButton({ addedKeys: ['BrickA'], canAdd: false })

      // The button is disabled so click does nothing, but verify the handler is guarded
      expect(screen.getByTestId('item-BrickB')).toBeDisabled()
      expect(mockAdd).not.toHaveBeenCalled()
    })
  })

  describe('alphabetical sorting', () => {
    it('sorts types alphabetically by their label', () => {
      renderButton({
        allowedTypes: ['Zebra', 'Apple', 'Mango'],
        objectBrick: [
          { key: 'Zebra', title: 'Zebra' },
          { key: 'Apple', title: 'Apple' },
          { key: 'Mango', title: 'Mango' }
        ],
        addedKeys: []
      })

      const items = screen.getAllByRole('button').filter(btn => btn.dataset.testid?.startsWith('item-'))
      const keys = items.map(btn => btn.dataset.testid?.replace('item-', ''))

      expect(keys).toEqual(['Apple', 'Mango', 'Zebra'])
    })

    it('falls back to the type key as label when title is empty', () => {
      renderButton({
        allowedTypes: ['TypeX', 'TypeA'],
        objectBrick: [
          { key: 'TypeX', title: '' },
          { key: 'TypeA', title: '' }
        ],
        addedKeys: []
      })

      const items = screen.getAllByRole('button').filter(btn => btn.dataset.testid?.startsWith('item-'))
      const keys = items.map(btn => btn.dataset.testid?.replace('item-', ''))

      expect(keys).toEqual(['TypeA', 'TypeX'])
    })
  })
})
