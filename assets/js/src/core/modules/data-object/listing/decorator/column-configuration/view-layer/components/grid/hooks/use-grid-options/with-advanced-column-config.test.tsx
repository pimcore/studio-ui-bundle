/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { renderHook } from '@testing-library/react'
import { type SelectedColumn } from '@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/selected-columns-provider'
import { withAdvancedColumnConfig } from './with-advanced-column-config'

// every translated string is marked, so a header that never saw `t()` is told apart from one that did
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => `t(${key})` })
}))

const STORE_TYPE = 'dataobject.classificationstore'
const FIELD_NAME = 'technicalAttributes'
const BASE_HEADER = 'base header'
const GROUP_TITLE = 'Dimensions'
const KEY_TITLE = 'Bauhöhe'

const useBaseGridOptions = (): any => ({
  transformGridColumn: () => ({ header: BASE_HEADER, meta: { fromBase: true } }),
  transformGridColumnDefinition: (columns: unknown) => columns,
  getGridProps: () => ({})
})

const definitionOf = (column: Partial<SelectedColumn>): any => {
  const { result } = renderHook(() => withAdvancedColumnConfig(useBaseGridOptions)())

  return result.current.transformGridColumn(column as SelectedColumn)
}

const headerOf = (column: Partial<SelectedColumn>): string => definitionOf(column).header as string

const storeColumn = (config: Record<string, unknown>, locale?: string): Partial<SelectedColumn> => ({
  key: FIELD_NAME,
  type: STORE_TYPE,
  locale,
  config: { groupId: 7, keyId: 2, variant: null, fieldDefinition: { fieldtype: 'input', name: 'height' }, ...config }
})

describe('withAdvancedColumnConfig', () => {
  it('leaves a column of any other type to the hook it decorates', () => {
    const definition = definitionOf({ key: 'id', type: 'system.id', config: {} })

    expect(definition).toEqual({ header: BASE_HEADER, meta: { fromBase: true } })
  })

  it('translates an adapter column by the title of its field definition', () => {
    expect(headerOf({
      key: 'carClass',
      type: 'dataobject.adapter',
      config: { fieldDefinition: { title: 'car.class' } }
    })).toBe('t(car.class)')
  })

  it('translates an object brick column by its key where the field definition states no title', () => {
    expect(headerOf({
      key: 'bodyStyle',
      type: 'dataobject.objectbrick',
      config: { fieldDefinition: { name: 'bodyStyle' } }
    })).toBe('t(bodyStyle)')
  })

  // a shared translation of the key or of the store field's title is what labels these columns
  // today, and a key with no label row has nothing better to show, so it keeps that header
  it('translates a classification store column whose key has no label row, as it does today', () => {
    expect(headerOf(storeColumn({ keyTitle: 'height', keyTitleTranslated: false }))).toBe(`t(${FIELD_NAME})`)
    expect(headerOf(storeColumn({}))).toBe(`t(${FIELD_NAME})`)
  })

  it('keeps translating the store field title of a classification store column whose key has no label row', () => {
    expect(headerOf(storeColumn({
      fieldDefinition: { fieldtype: 'input', name: 'height', title: 'technical.attributes' },
      keyTitleTranslated: false
    }))).toBe('t(technical.attributes)')
  })

  it('shows the key label a label row supplied, without translating it again', () => {
    expect(headerOf(storeColumn({ keyTitle: 'Bauhöhe', keyTitleTranslated: true }))).toBe('Bauhöhe')
  })

  it('keeps the variant and locale suffixes on a key label', () => {
    const header = headerOf(storeColumn({
      keyTitle: 'Bauhöhe',
      keyTitleTranslated: true,
      variant: 'metric',
      fieldDefinition: { fieldtype: 'multiValue', name: 'height', variants: [{ name: 'metric', label: 'Metric' }] }
    }, 'de'))

    expect(header).toBe('Bauhöhe (Metric) (de)')
  })

  it('keeps the variant and locale suffixes where the key has no label row', () => {
    const header = headerOf(storeColumn({
      keyTitleTranslated: false,
      variant: 'metric',
      fieldDefinition: { fieldtype: 'multiValue', name: 'height', variants: [{ name: 'metric', label: 'Metric' }] }
    }, 'de'))

    expect(header).toBe(`t(${FIELD_NAME}) (Metric) (de)`)
  })

  // AC1: the group the key belongs to goes in front of the key label, the suffixes stay behind it
  describe('the group half of the header', () => {
    const variantDefinition = { fieldtype: 'multiValue', name: 'height', variants: [{ name: 'metric', label: 'Metric' }] }

    it('shows the group title in front of the key label, with the variant and locale suffixes last', () => {
      const header = headerOf(storeColumn({
        keyTitle: KEY_TITLE,
        keyTitleTranslated: true,
        groupTitle: GROUP_TITLE,
        groupTitleTranslated: true,
        variant: 'metric',
        fieldDefinition: variantDefinition
      }, 'de'))

      expect(header).toBe(`${GROUP_TITLE} - ${KEY_TITLE} (Metric) (de)`)
    })

    it('translates a group title that no label row supplied, and leaves the key half as it was', () => {
      expect(headerOf(storeColumn({
        keyTitle: KEY_TITLE,
        keyTitleTranslated: true,
        groupTitle: 'dimensions',
        groupTitleTranslated: false
      }))).toBe(`t(dimensions) - ${KEY_TITLE}`)
    })

    it('puts the group title in front of a key half the header still translates', () => {
      expect(headerOf(storeColumn({
        groupTitle: GROUP_TITLE,
        groupTitleTranslated: true,
        keyTitleTranslated: false
      }))).toBe(`${GROUP_TITLE} - t(${FIELD_NAME})`)
    })

    // AC10: a group that resolved no title leaves the header exactly as it reads today
    it('leaves the header untouched where the group resolved no title', () => {
      const today = headerOf(storeColumn({ keyTitle: KEY_TITLE, keyTitleTranslated: true, variant: 'metric', fieldDefinition: variantDefinition }, 'de'))

      expect(headerOf(storeColumn({
        keyTitle: KEY_TITLE,
        keyTitleTranslated: true,
        groupTitle: null,
        groupTitleTranslated: false,
        variant: 'metric',
        fieldDefinition: variantDefinition
      }, 'de'))).toBe(today)
      expect(today).toBe(`${KEY_TITLE} (Metric) (de)`)
    })
  })

  it('carries the field type and the column config through to the cell meta', () => {
    const definition = definitionOf(storeColumn({ keyTitle: 'Bauhöhe', keyTitleTranslated: true }))

    expect(definition.meta.fromBase).toBe(true)
    expect(definition.meta.config.dataObjectType).toBe('input')
    expect(definition.meta.config.dataObjectConfig.keyId).toBe(2)
  })
})
