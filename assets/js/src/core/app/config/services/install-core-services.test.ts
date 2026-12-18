/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import 'reflect-metadata'
import { container } from '@Pimcore/app/depency-injection'
import { installCoreServices } from './install-core-services'
import { serviceIds } from './service-ids'

// The service graph imports the whole component library; its (ESM only) styling helper is not needed to resolve services.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/modules/ant-design/hooks/use-css-component-hash', () => ({
  useCssComponentHash: () => ''
}))

describe('installCoreServices', () => {
  // Same as the app: the services go into the global container, which some dynamic types also read directly
  beforeAll(() => {
    installCoreServices(container)
  })

  it('binds every service id exactly once', () => {
    const ambiguous: string[] = []

    for (const id of Object.values(serviceIds)) {
      if (!container.isBound(id)) {
        continue
      }

      try {
        container.get(id)
      } catch (error) {
        if (error instanceof Error && error.message.includes('Ambiguous')) {
          ambiguous.push(id)
        }
      }
    }

    expect(ambiguous).toEqual([])
  })

  it('resolves every bound core service', () => {
    const failures: string[] = []

    for (const id of Object.values(serviceIds)) {
      if (!container.isBound(id)) {
        continue
      }

      try {
        expect(container.get(id)).toBeDefined()
      } catch (error) {
        failures.push(`${id}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`)
      }
    }

    expect(failures).toEqual([])
  })

  it('creates the transformation field collection registries from their dynamic type registries', () => {
    const imageRegistry = container.get(serviceIds['DynamicTypes/TransformationFieldCollectionRegistry'])
    const videoRegistry = container.get(serviceIds['DynamicTypes/VideoTransformationFieldCollectionRegistry'])

    expect(imageRegistry).toBeDefined()
    expect(videoRegistry).toBeDefined()
    expect(container.get(serviceIds['DynamicTypes/TransformationFieldCollectionRegistry'])).toBe(imageRegistry)
  })
})
