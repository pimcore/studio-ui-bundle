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
import userEvent from '@testing-library/user-event'
import { Form as AntForm } from 'antd'
import { DynamicTypeBatchEditMetadataManyToManyRelationComponent } from './dynamic-type-batch-edit-metadata-many-to-many-relation-component'

const mockRelation = jest.fn()

// The real relation field pulls in the whole component library; its props and onChange are what matters here.
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/many-to-many-relation/many-to-many-relation', () => ({
  ManyToManyRelation: (props: any) => {
    mockRelation(props)
    return (
      <button
        onClick={ () => { props.onChange([{ id: 81, type: 'object' }]) } }
        type='button'
      >select relation</button>
    )
  }
}))
jest.mock('@Pimcore/components/form/form', () => {
  const { Form } = jest.requireActual('antd')
  const { createContext, useContext, useMemo } = jest.requireActual('react')
  const Prefix = createContext([])
  const Group = ({ name, children }: any): React.JSX.Element => {
    const parent = useContext(Prefix)
    const prefix = useMemo(() => [...parent, ...[name].flat()], [parent, name])

    return <Prefix.Provider value={ prefix }>{children}</Prefix.Provider>
  }
  const Item = ({ name, ...props }: any): React.JSX.Element => (
    <Form.Item
      { ...props }
      name={ [...useContext(Prefix), ...[name].flat()] }
    />
  )
  return { Form: { Group, Item } }
})
jest.mock('@Pimcore/components/segmented/segmented', () => ({ Segmented: jest.requireActual('antd').Segmented }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

describe('DynamicTypeBatchEditMetadataManyToManyRelationComponent', () => {
  const definition = {
    objectsAllowed: true,
    assetsAllowed: false,
    documentsAllowed: false,
    classes: [{ classes: 'Car' }],
    assetTypes: [],
    documentTypes: [],
    maxItems: 5
  }

  const setup = (config: any): ReturnType<typeof AntForm.useForm>[0] => {
    let formInstance: any
    const Wrapper = (): React.JSX.Element => {
      const [form] = AntForm.useForm()
      formInstance = form
      return (
        <AntForm form={ form }>
          <DynamicTypeBatchEditMetadataManyToManyRelationComponent
            batchEdit={ { key: 'CarImages.cars', config } as any }
          />
        </AntForm>
      )
    }
    render(<Wrapper />)
    return formInstance
  }

  beforeEach(() => { mockRelation.mockClear() })

  it('restricts the relation field to what the field definition allows', () => {
    setup({ definition })

    expect(mockRelation).toHaveBeenCalledWith(expect.objectContaining({
      dataObjectsAllowed: true,
      assetsAllowed: false,
      documentsAllowed: false,
      allowedClasses: ['Car'],
      maxItems: 5
    }))
  })

  it('stores the chosen append mode together with the selected relations', async () => {
    const form = setup({ definition })

    expect(form.getFieldsValue()).toEqual({ 'CarImages.cars': { action: 'replace', data: null } })

    await userEvent.click(screen.getByText('batch-edit.append-mode.add'))
    await act(async () => { await userEvent.click(screen.getByText('select relation')) })

    expect(form.getFieldsValue()).toEqual({ 'CarImages.cars': { action: 'add', data: [{ id: 81, type: 'object' }] } })
  })

  it('throws when the field definition is missing', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => setup({})).toThrow('Field definition is missing in config')
    consoleError.mockRestore()
  })
})
