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
import { AreablockEditable, type AreablockRenderTrigger } from './areablock-editable'
import { useDynamicEditablesContext } from '../../contexts/dynamic-editables-context'
import { type AbstractDocumentEditableDefinition } from '../../dynamic-type-document-editable-abstract'
import { useAreablockEditable } from './hooks/use-areablock-editable'

const definition = (id: string): AbstractDocumentEditableDefinition => ({ id } as unknown as AbstractDocumentEditableDefinition)

const outerDefinition = definition('outer-nested-area-option')
const innerDefinition = definition('inner-nested-area-option')

// stands in for the nested AreaEditable of a newly added brick, which reads the definitions from the context
const ContextProbe = (): React.JSX.Element => {
  const ids = useDynamicEditablesContext().map(({ id }) => id)

  return <span data-testid="context-ids">{ ids.join(',') }</span>
}

jest.mock('@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/components/editables-renderer/dynamic-editables-renderer', () => ({
  // the editables of the brick are rendered below the areablock, the outer brick contains the inner areablock
  DynamicEditablesRenderer: ({ editableDefinitions }: { editableDefinitions: Array<{ id: string }> }) => {
    const { AreablockEditable: Inner } = jest.requireActual('./areablock-editable')
    const hasInnerAreablock = editableDefinitions.some(({ id }) => id === 'outer-nested-area-option')

    return (
      <>
        <ContextProbe />
        {hasInnerAreablock && (
        <Inner
          editableName="inner"
          renderTrigger={ jest.fn() as unknown as AreablockRenderTrigger }
        />
        )}
      </>
    )
  }
}))
jest.mock('./hooks/use-areablock-editable', () => ({ useAreablockEditable: jest.fn() }))
jest.mock('./hooks/use-areablock-controls', () => ({ useAreablockControls: () => ({ renderAreablockToolbar: () => null }) }))
jest.mock('./components/areablock-dialog/areablock-dialog', () => ({ AreablockDialog: () => null }))

const mockDynamicEditables = (byAreablock: Record<string, AbstractDocumentEditableDefinition[]>): void => {
  (useAreablockEditable as jest.Mock).mockImplementation(({ areablockManager }: { areablockManager: { editableName: string } }) => ({
    dynamicEditables: byAreablock[areablockManager.editableName] ?? []
  }))
}

describe('AreablockEditable', () => {
  const renderTrigger = jest.fn() as unknown as AreablockRenderTrigger

  it('provides the definitions of a newly added brick to the editables rendered below it', () => {
    mockDynamicEditables({ outer: [outerDefinition] })

    render(<AreablockEditable
      editableName="outer"
      renderTrigger={ renderTrigger }
           />)

    expect(screen.getAllByTestId('context-ids')[0]).toHaveTextContent('outer-nested-area-option')
  })

  it('merges the definitions of the parent areablock into a nested areablock', () => {
    mockDynamicEditables({ outer: [outerDefinition], inner: [innerDefinition] })

    render(<AreablockEditable
      editableName="outer"
      renderTrigger={ renderTrigger }
           />)

    const [outerIds, innerIds] = screen.getAllByTestId('context-ids')
    expect(outerIds).toHaveTextContent('outer-nested-area-option')
    expect(innerIds).toHaveTextContent('outer-nested-area-option,inner-nested-area-option')
  })
})
