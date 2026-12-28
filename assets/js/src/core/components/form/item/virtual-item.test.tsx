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
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Form } from 'antd'
import { isNull } from 'lodash'
import { KeyedFormItem } from '../controls/keyed-list/form-item/keyed-form-item'
import { KeyedList } from '../controls/keyed-list/keyed-list'
import { NumberedFormItem } from '../controls/numbered-list/form-item/numbered-form-item'
import { NumberedList } from '../controls/numbered-list/numbered-list'
import { ItemProvider } from './provider/item/item-provider'
import { useItem } from './provider/item/use-item'
import { LabelExtraProvider } from './provider/label-extra/label-extra-provider'
import { VirtualItem } from './virtual-item'

// The real Space transitively imports antd-style (untranspiled ESM), which jest
// cannot load — same reason as keyed-list.test.tsx.
jest.mock('@Pimcore/components/space/space', () => ({
  Space: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
}))

jest.mock('@Pimcore/components/tooltip/tooltip', () => ({
  Tooltip: ({ children }: { children?: React.ReactNode }) => children
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: () => <span data-testid="tooltip-icon" />
}))

jest.mock('./virtual-item.styles', () => ({
  useStyles: () => ({ styles: { virtualItem: 'virtual-item' } })
}))

jest.mock('@Pimcore/components/form/use-form', () => ({
  useFormInstance: () => null
}))

jest.mock('../form', () => ({
  Form: { Group: jest.requireActual('../group/group').Group }
}))

jest.mock('./hooks/use-virtual-validator-registry', () => ({
  useVirtualValidatorRegistry: () => null
}))

jest.mock('./hooks/use-virtual-validation', () => ({
  useVirtualValidation: () => ({
    validationState: { validateStatus: '', errors: [], warnings: [] },
    validate: jest.fn()
  })
}))

describe('VirtualItem', () => {
  it('renders the label extra at the end of the label row, after the label and its tooltip icon', () => {
    render(
      <LabelExtraProvider extra={ <button type="button">restore</button> }>
        <VirtualItem
          label="Name"
          name="field"
          tooltip="A description"
        >
          <input />
        </VirtualItem>
      </LabelExtraProvider>
    )

    const button = screen.getByRole('button', { name: 'restore' })
    const label = screen.getByText('Name').closest('label')
    const tooltipIcon = screen.getByTestId('tooltip-icon')

    // The label element owns the name and the tooltip icon; the extra follows it.
    expect(label).toContainElement(tooltipIcon)
    expect(label).not.toContainElement(button)
    expect(label?.parentElement?.parentElement).toBe(button.parentElement)
    expect(button.compareDocumentPosition(tooltipIcon)).toBe(Node.DOCUMENT_POSITION_PRECEDING)
  })

  it('renders no label extra outside a provider', () => {
    render(
      <VirtualItem
        label="Name"
        name="field"
      >
        <input />
      </VirtualItem>
    )

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('hides a hidden item inline and leaves a shown item\'s display to its classes', () => {
    const { rerender } = render(
      <VirtualItem
        className="field-layout"
        hidden
        label="Name"
        name="field"
      >
        <input />
      </VirtualItem>
    )

    const item = screen.getByText('Name').closest<HTMLElement>('.field-layout')!
    expect(item.style.display).toBe('none')

    rerender(
      <VirtualItem
        className="field-layout"
        label="Name"
        name="field"
      >
        <input />
      </VirtualItem>
    )

    expect(item.style.display).toBe('')
  })
})

const hasRequiredMarker = (container: HTMLElement): boolean =>
  !isNull(container.querySelector('.required-indicator'))

describe('VirtualItem required marker', () => {
  it('shows the marker for an explicit required prop (mandatory field in a field collection / object brick)', () => {
    const { container } = render(
      <VirtualItem
        label="Mytext"
        name={ ['mytext'] }
        required
      />
    )

    expect(hasRequiredMarker(container)).toBe(true)
  })

  it('shows the marker for a required rule', () => {
    const { container } = render(
      <VirtualItem
        label="Mytext"
        name={ ['mytext'] }
        rules={ [{ required: true }] }
      />
    )

    expect(hasRequiredMarker(container)).toBe(true)
  })

  it('lets an explicit required={false} override a required rule, like antd Form.Item', () => {
    const { container } = render(
      <VirtualItem
        label="Mytext"
        name={ ['mytext'] }
        required={ false }
        rules={ [{ required: true }] }
      />
    )

    expect(hasRequiredMarker(container)).toBe(false)
  })

  it('shows no marker when neither required nor a required rule is set', () => {
    const { container } = render(
      <VirtualItem
        label="Mytext"
        name={ ['mytext'] }
      />
    )

    expect(hasRequiredMarker(container)).toBe(false)
  })
})

const TextControl = ({ id, onChange, value }: React.ComponentProps<'input'>): React.JSX.Element => (
  <input
    id={ id }
    onChange={ onChange }
    value={ value ?? '' }
  />
)

const ButtonControl = ({ onClick }: { onClick: () => void }): React.JSX.Element => {
  const { id } = useItem()

  return (
    <button
      id={ id }
      onClick={ onClick }
      type="button"
    >
      Edit
    </button>
  )
}

describe('VirtualItem label association', () => {
  it('focuses the matching control when an object brick label is clicked', async () => {
    render(
      <ItemProvider item={ { name: 'attributes' } }>
        <KeyedList value={ { dimensions: { height: '80', width: '120' } } }>
          <KeyedFormItem
            Component={ Form.Item }
            componentProps={ { name: ['dimensions', 'height'], label: 'Height', children: <TextControl /> } }
          />
          <KeyedFormItem
            Component={ Form.Item }
            componentProps={ { name: ['dimensions', 'width'], label: 'Width', children: <TextControl /> } }
          />
        </KeyedList>
      </ItemProvider>
    )

    expect(screen.getByRole('textbox', { name: 'Height' })).toHaveValue('80')
    expect(screen.getByRole('textbox', { name: 'Width' })).toHaveValue('120')

    await userEvent.click(screen.getByText('Height'))
    expect(screen.getByRole('textbox', { name: 'Height' })).toHaveFocus()

    await userEvent.click(screen.getByText('Width'))
    expect(screen.getByRole('textbox', { name: 'Width' })).toHaveFocus()
  })

  it('forwards an explicit field ID to a numbered list control', () => {
    render(
      <ItemProvider item={ { name: 'dimensions' } }>
        <NumberedList value={ [{ height: '80' }] }>
          <NumberedFormItem
            Component={ Form.Item }
            componentProps={ { id: 'first-height', name: [0, 'height'], label: 'Height', children: <TextControl /> } }
          />
        </NumberedList>
      </ItemProvider>
    )

    expect(screen.getByRole('textbox', { name: 'Height' })).toHaveAttribute('id', 'first-height')
  })

  it('keeps an ID supplied by the control', () => {
    render(
      <ItemProvider item={ { name: 'attributes' } }>
        <KeyedList value={ { dimensions: { height: '80' } } }>
          <KeyedFormItem
            Component={ Form.Item }
            componentProps={ { name: ['dimensions', 'height'], label: 'Height', children: <TextControl id="existing-height" /> } }
          />
        </KeyedList>
      </ItemProvider>
    )

    expect(screen.getByRole('textbox', { name: 'Height' })).toHaveAttribute('id', 'existing-height')
  })

  it('focuses an editor button from its label without activating it', () => {
    const openEditor = jest.fn()
    render(
      <VirtualItem label="Link">
        <ButtonControl onClick={ openEditor } />
      </VirtualItem>
    )

    fireEvent.click(screen.getByText('Link'))

    expect(screen.getByRole('button', { name: 'Link' })).toHaveFocus()
    expect(openEditor).not.toHaveBeenCalled()
  })
})
