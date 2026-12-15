/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type AbstractDocumentEditableDefinition } from '@Pimcore/modules/element/dynamic-types/definitions/document/editable/dynamic-type-document-editable-abstract'

const dynamicType = {
  transformValueForApi: (value: unknown) => ({ transformed: value })
}

const defaultRegistry = { hasDynamicType: () => true, getDynamicType: () => dynamicType }
let mockRegistry: { hasDynamicType: () => boolean, getDynamicType: () => unknown } = defaultRegistry
let containerGetImpl = (): unknown => mockRegistry

jest.mock('@Pimcore/app/depency-injection', () => ({
  container: { get: () => containerGetImpl() }
}))
jest.mock('@Pimcore/app/config/services/service-ids', () => ({
  serviceIds: { 'DynamicTypes/DocumentEditableRegistry': 'documentEditableRegistry' }
}))

const { documentEditableApi } = jest.requireActual('./editable-data')

const definition = (id: string, name: string): AbstractDocumentEditableDefinition =>
  ({ id, name, type: 'link', realName: name } as unknown as AbstractDocumentEditableDefinition)

describe('documentEditableApi dynamic editables', () => {
  beforeEach(() => {
    (window as unknown as { editableDefinitions: unknown[] }).editableDefinitions = []
    documentEditableApi.removeValues(['block:1.link', 'block:2.link'])
    documentEditableApi.unregisterDynamicEditables(['row-1', 'row-2'])
  })

  it('keeps the definition of an unregistered editable as long as its value is still part of the document', () => {
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link'), definition('row-2', 'block:2.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: { internal: 5 } } })

    // The renderer of a dialog-owned block row unmounts with the dialog, before the autosave serializes.
    documentEditableApi.unregisterDynamicEditables(['row-1', 'row-2'])

    expect(documentEditableApi.getEditableDefinitions().map((d: AbstractDocumentEditableDefinition) => d.id)).toEqual(['row-1'])
    expect(documentEditableApi.getValues(true)['block:1.link']).toEqual({ type: 'link', data: { transformed: { internal: 5 } } })
  })

  it('drops the definition once the value is gone', () => {
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: {} } })

    documentEditableApi.removeValues(['block:1.link'])
    documentEditableApi.unregisterDynamicEditables(['row-1'])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: { internal: 5 } } })

    expect(documentEditableApi.getEditableDefinitions()).toEqual([])
    expect(documentEditableApi.getValues(true)['block:1.link']).toEqual({ type: 'link', data: { internal: 5 } })
  })

  it('drops a kept definition once it is unregistered again after its value was removed', () => {
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: {} } })

    documentEditableApi.unregisterDynamicEditables(['row-1'])
    expect(documentEditableApi.getEditableDefinitions().map((d: AbstractDocumentEditableDefinition) => d.id)).toEqual(['row-1'])

    documentEditableApi.removeValues(['block:1.link'])
    documentEditableApi.unregisterDynamicEditables(['row-1'])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: { internal: 5 } } })

    expect(documentEditableApi.getEditableDefinitions()).toEqual([])
  })

  it('ignores ids that were never registered', () => {
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: {} } })

    expect(() => { documentEditableApi.unregisterDynamicEditables(['unknown', 'row-1']) }).not.toThrow()
    expect(documentEditableApi.getEditableDefinitions().map((d: AbstractDocumentEditableDefinition) => d.id)).toEqual(['row-1'])
  })

  it('replaces a kept definition when the same id is registered again', () => {
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: {} }, 'block:2.link': { type: 'link', data: {} } })
    documentEditableApi.unregisterDynamicEditables(['row-1'])

    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:2.link')])

    expect(documentEditableApi.getEditableDefinitions().map((d: AbstractDocumentEditableDefinition) => d.name)).toEqual(['block:2.link'])
  })

  it('never lists a kept definition without a value, even next to the initial editables', () => {
    (window as unknown as { editableDefinitions: unknown[] }).editableDefinitions = [definition('initial', 'headline')]
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ headline: { type: 'input', data: 'x' }, 'block:1.link': { type: 'link', data: {} } })
    documentEditableApi.unregisterDynamicEditables(['row-1'])
    documentEditableApi.removeValues(['block:1.link'])

    expect(documentEditableApi.getEditableDefinitions().map((d: AbstractDocumentEditableDefinition) => d.id)).toEqual(['initial'])

    documentEditableApi.removeValues(['headline'])
  })
})

describe('documentEditableApi values and inheritance', () => {
  beforeEach(() => {
    (window as unknown as { editableDefinitions: unknown[] }).editableDefinitions = []
    mockRegistry = defaultRegistry
    containerGetImpl = () => mockRegistry
    documentEditableApi.removeValues(['headline', 'block:1.link'])
    documentEditableApi.unregisterDynamicEditables(['row-1'])
  })

  it('stores, updates and lists values as copies', () => {
    documentEditableApi.initializeValues({ headline: { type: 'input', data: 'first' } })
    documentEditableApi.updateValue('headline', { type: 'input', data: 'second' })

    expect(documentEditableApi.getValue('headline')).toEqual({ type: 'input', data: 'second' })

    const snapshot = documentEditableApi.getValues()
    snapshot.headline = { type: 'input', data: 'hijacked' }
    expect(documentEditableApi.getValue('headline')).toEqual({ type: 'input', data: 'second' })
  })

  it('keeps a value untransformed when its type has no dynamic type registered', () => {
    mockRegistry = { hasDynamicType: () => false, getDynamicType: () => dynamicType }
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: { internal: 5 } } })

    expect(documentEditableApi.getValues(true)['block:1.link']).toEqual({ type: 'link', data: { internal: 5 } })
  })

  it('keeps a value untransformed when the registry is not resolvable', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    containerGetImpl = () => { throw new Error('container gone') }
    documentEditableApi.registerDynamicEditables([definition('row-1', 'block:1.link')])
    documentEditableApi.initializeValues({ 'block:1.link': { type: 'link', data: { internal: 5 } } })

    expect(documentEditableApi.getValues(true)['block:1.link']).toEqual({ type: 'link', data: { internal: 5 } })
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('tracks the inheritance state per editable, defaulting to not inherited', () => {
    expect(documentEditableApi.getInheritanceState('headline')).toBe(false)

    documentEditableApi.initializeInheritanceState({ headline: true })
    expect(documentEditableApi.getInheritanceState('headline')).toBe(true)

    documentEditableApi.setInheritanceState('headline', false)
    expect(documentEditableApi.getInheritanceState('headline')).toBe(false)
  })
})

describe('documentEditableApi highlight editables', () => {
  afterEach(() => {
    documentEditableApi.setHighlightEditables(false)
  })

  it('notifies subscribed listeners about changes but not about repeats', () => {
    const listener = jest.fn()
    const unsubscribe = documentEditableApi.subscribeHighlightEditables(listener)

    documentEditableApi.setHighlightEditables(true)
    documentEditableApi.setHighlightEditables(true)

    expect(documentEditableApi.getHighlightEditables()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith(true)

    unsubscribe()
    documentEditableApi.setHighlightEditables(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('keeps notifying the other listeners when one of them fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const failing = jest.fn(() => { throw new Error('listener broke') })
    const following = jest.fn()
    const unsubscribeFailing = documentEditableApi.subscribeHighlightEditables(failing)
    const unsubscribeFollowing = documentEditableApi.subscribeHighlightEditables(following)

    documentEditableApi.setHighlightEditables(true)

    expect(following).toHaveBeenCalledWith(true)
    expect(warnSpy).toHaveBeenCalled()

    unsubscribeFailing()
    unsubscribeFollowing()
    warnSpy.mockRestore()
  })
})
