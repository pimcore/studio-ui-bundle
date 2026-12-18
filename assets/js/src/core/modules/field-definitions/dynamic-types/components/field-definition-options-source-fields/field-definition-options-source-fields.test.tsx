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
 * The options panel is shared: class definitions and custom layouts render it too. The slot it
 * offers under the configured options grid therefore has to be refused everywhere but the
 * classification store, whatever a provider above it says.
 */

import React from 'react'
import { render, screen } from '@testing-library/react'
import { AreaProvider } from '@Pimcore/modules/field-definitions/components/editor/area-provider'
import { ConfiguredOptionsActionProvider } from './configured-options-action-context'
import { FieldDefinitionOptionsSourceFields } from './field-definition-options-source-fields'

// The real @sdk/components barrel transitively imports antd-style (untranspiled ESM), which jest
// cannot load. The stand-ins keep what is asserted on here: the label of each form item and the
// document order the panel renders its children in.
let formValues: Record<string, unknown> = {}

jest.mock('@sdk/components', () => ({
  Form: {
    Item: ({ children, label, name }: any) => (
      <div
        data-label={ typeof label === 'string' ? label : '' }
        data-name={ String(name ?? '') }
        data-testid='form-item'
      >
        {children}
      </div>
    ),
    Conditional: ({ children, condition }: any) => (condition(formValues) === true ? children : null)
  },
  FormKit: { Panel: ({ children }: any) => <div>{children}</div> },
  Input: () => null,
  Select: () => null
}))

jest.mock(
  '@Pimcore/modules/field-definitions/dynamic-types/components/field-definition-select-options-grid/field-definition-select-options-grid',
  () => ({ FieldDefinitionSelectOptionsGrid: () => <span data-testid='options-grid' /> })
)

jest.mock('@Pimcore/modules/field-definitions/dynamic-types/hooks/use-class-select-options', () => ({
  useClassSelectOptions: () => []
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

const SLOT = 'options-action'
const DEFAULT_VALUE = 'default-value-field'

const renderPanel = (area: string[], withProvider = true): void => {
  const panel = (
    <FieldDefinitionOptionsSourceFields
      renderAdditionalConfigureFields={ () => <span data-testid={ DEFAULT_VALUE } /> }
    />
  )

  render(
    <AreaProvider area={ area }>
      { withProvider
        ? (
          <ConfiguredOptionsActionProvider render={ () => <span data-testid={ SLOT } /> }>
            {panel}
          </ConfiguredOptionsActionProvider>
          )
        : panel }
    </AreaProvider>
  )
}

/** Where a node sits among every node the panel rendered, so placement can be asserted. */
const positionOf = (testId: string): number => {
  const rendered = [...document.querySelectorAll('[data-testid]')]

  return rendered.indexOf(screen.getByTestId(testId))
}

describe('FieldDefinitionOptionsSourceFields', () => {
  beforeEach(() => {
    formValues = { optionsProviderType: 'configure' }
  })

  it('renders the slot under the options grid and above the default value', () => {
    renderPanel(['classification-store'])

    expect(screen.getByTestId(SLOT)).toBeInTheDocument()
    expect(positionOf('options-grid')).toBeLessThan(positionOf(SLOT))
    expect(positionOf(SLOT)).toBeLessThan(positionOf(DEFAULT_VALUE))
  })

  it('refuses the slot outside the classification store, provider or no provider', () => {
    renderPanel(['class-definition'])

    expect(screen.queryByTestId(SLOT)).not.toBeInTheDocument()
    expect(screen.getByTestId('options-grid')).toBeInTheDocument()
    expect(screen.getByTestId(DEFAULT_VALUE)).toBeInTheDocument()
  })

  it('renders nothing of its own where no area filled the slot', () => {
    renderPanel(['classification-store'], false)

    expect(screen.queryByTestId(SLOT)).not.toBeInTheDocument()
    expect(screen.getByTestId('options-grid')).toBeInTheDocument()
  })

  it.each(['select_options', 'class'])(
    'takes the slot away with the configured options when the source is %s',
    (optionsProviderType) => {
      formValues = { optionsProviderType }
      renderPanel(['classification-store'])

      expect(screen.queryByTestId('options-grid')).not.toBeInTheDocument()
      expect(screen.queryByTestId(SLOT)).not.toBeInTheDocument()
    }
  )
})
