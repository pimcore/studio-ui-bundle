/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('@Pimcore/app/depency-injection', () => ({ container: { get: jest.fn() } }))
jest.mock('@Pimcore/app/config/services/service-ids', () => ({ serviceIds: {} }))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/field-label', () => ({ FieldLabel: () => null }))
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/providers/field-width/field-width-provider', () => ({ defaultFieldWidthValues: {} }))
jest.mock('./components/grid-cells/image/default-preview', () => ({ DefaultPreview: () => null }))
jest.mock('@sdk/utils', () => ({ isNonEmptyString: (value: unknown) => typeof value === 'string' && value !== '' }))
jest.mock('@Pimcore/utils/helpers', () => ({ respectLineBreak: (value: unknown) => value }))
jest.mock('i18next', () => ({ t: (key: string) => `translated:${key}` }))

const { DynamicTypeObjectDataAbstract } = jest.requireActual('./dynamic-type-object-data-abstract')

class TestType extends DynamicTypeObjectDataAbstract {
  id = 'test'
}

describe('DynamicTypeObjectDataAbstract.canReadValue', () => {
  it.each(['Unit 1', 20, {}, [], null, undefined])('reads %p', (value) => {
    expect(new TestType().canReadValue(value)).toBe(true)
  })
})

// The tooltip of a classification store key is composed by the backend from the key's title and its
// description, and may already carry the requested language. Everything else keeps being looked up.
describe('DynamicTypeObjectDataAbstract.getObjectDataFormItemProps tooltip', () => {
  const COMPOSED_TOOLTIP = 'Bauhöhe - Höhe des Rades'

  const tooltipOf = (props: Record<string, unknown>): unknown =>
    new TestType()
      .getObjectDataFormItemProps({ name: 'height', tooltip: COMPOSED_TOOLTIP, ...props })
      .tooltip?.title

  it('renders a tooltip the backend resolved as it stands', () => {
    expect(tooltipOf({ tooltipTranslated: true })).toBe(COMPOSED_TOOLTIP)
  })

  it.each([
    ['the flag says false', { tooltipTranslated: false }],
    ['the flag is absent', {}]
  ])('still looks the tooltip up when %s', (_case, props) => {
    expect(tooltipOf(props)).toBe(`translated:${COMPOSED_TOOLTIP}`)
  })

  it('offers no tooltip where the definition carries none', () => {
    expect(new TestType().getObjectDataFormItemProps({ name: 'height', tooltip: null }).tooltip).toBeUndefined()
  })
})
