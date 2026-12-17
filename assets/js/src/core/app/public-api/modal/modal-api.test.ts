/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ModalApi } from './modal-api'

interface ModalApiModule { modalApi: ModalApi }

const loadModule = (): ModalApiModule => {
  let module: ModalApiModule | undefined
  jest.isolateModules(() => {
    module = jest.requireActual<ModalApiModule>('./modal-api')
  })

  return module!
}

describe('modalApi', () => {
  it('refuses every modal call before the antd modal instance is set', () => {
    const { modalApi } = loadModule()

    for (const method of ['info', 'success', 'error', 'warning', 'confirm'] as const) {
      expect(() => modalApi[method]({ title: 'x' })).toThrow('Modal instance not initialized')
    }
  })

  it('delegates every modal call to the registered instance', () => {
    const { modalApi } = loadModule()
    const instance = {
      info: jest.fn(() => 'info-result'),
      success: jest.fn(() => 'success-result'),
      error: jest.fn(() => 'error-result'),
      warning: jest.fn(() => 'warning-result'),
      confirm: jest.fn(() => 'confirm-result')
    }

    modalApi.setModalInstance(instance as unknown as Parameters<ModalApi['setModalInstance']>[0])

    for (const method of ['info', 'success', 'error', 'warning', 'confirm'] as const) {
      expect(modalApi[method]({ title: method })).toBe(`${method}-result`)
      expect(instance[method]).toHaveBeenCalledWith({ title: method })
    }
  })
})
