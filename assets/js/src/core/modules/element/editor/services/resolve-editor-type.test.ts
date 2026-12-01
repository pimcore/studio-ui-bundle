/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { TypeRegistry } from './type-registry'
import { resolveEditorType } from './resolve-editor-type'

const mockTrackError = jest.fn()

// like the real trackError(): it shows the error modal and throws for a GeneralError
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: Error) => {
    mockTrackError(error)
    throw new Error(error.message)
  },
  GeneralError: class GeneralError extends Error {}
}))

describe('resolveEditorType', () => {
  const unknownType = { name: 'unknown', tabManagerServiceId: 'Asset/Editor/UnknownTabManager' }
  const imageType = { name: 'image', tabManagerServiceId: 'Asset/Editor/ImageTabManager' }

  let typeRegistry: TypeRegistry

  beforeEach(() => {
    mockTrackError.mockClear()
    typeRegistry = new TypeRegistry()
    typeRegistry.register(unknownType)
    typeRegistry.register(imageType)
  })

  it('returns the editor type registered for the element type', () => {
    expect(resolveEditorType(typeRegistry, 'image', 'unknown')).toBe(imageType)
  })

  it('falls back to the default editor type for an unregistered element type without reporting an error', () => {
    expect(resolveEditorType(typeRegistry, 'cad', 'unknown')).toBe(unknownType)
    expect(mockTrackError).not.toHaveBeenCalled()
  })

  it('reports an error if the fallback editor type is not registered either', () => {
    expect(() => resolveEditorType(typeRegistry, 'cad', 'missing')).toThrow('No type with the name "missing" found')
    expect(mockTrackError).toHaveBeenCalledTimes(1)
  })
})
