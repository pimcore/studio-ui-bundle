/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { classificationStoreKeyLabel } from './classification-store-key-label'

const STORE_TYPE = 'dataobject.classificationstore'

describe('classificationStoreKeyLabel', () => {
  it('takes the key title a label row supplied', () => {
    expect(classificationStoreKeyLabel({
      type: STORE_TYPE,
      config: { keyTitle: 'Bauhöhe', keyTitleTranslated: true }
    })).toBe('Bauhöhe')
  })

  // below a label row the title is the technical name, which the header still has to translate
  it('takes no title that no label row supplied', () => {
    expect(classificationStoreKeyLabel({
      type: STORE_TYPE,
      config: { keyTitle: 'height', keyTitleTranslated: false }
    })).toBeUndefined()
  })

  it('takes no title from a column configuration that states no provenance', () => {
    expect(classificationStoreKeyLabel({ type: STORE_TYPE, config: { keyTitle: 'Bauhöhe' } })).toBeUndefined()
  })

  it('takes no title where the key resolved to none', () => {
    expect(classificationStoreKeyLabel({ type: STORE_TYPE, config: { keyTitle: null, keyTitleTranslated: true } })).toBeUndefined()
    expect(classificationStoreKeyLabel({ type: STORE_TYPE, config: { keyTitle: '', keyTitleTranslated: true } })).toBeUndefined()
  })

  it('takes nothing from a column of another type, whatever its configuration carries', () => {
    expect(classificationStoreKeyLabel({
      type: 'dataobject.objectbrick',
      config: { keyTitle: 'Bauhöhe', keyTitleTranslated: true }
    })).toBeUndefined()
  })

  it('takes nothing from a column without a configuration', () => {
    expect(classificationStoreKeyLabel({ type: STORE_TYPE })).toBeUndefined()
    expect(classificationStoreKeyLabel({ type: STORE_TYPE, config: null })).toBeUndefined()
  })
})
