/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import dayjs from 'dayjs'
import { resolveComponentLocale } from './resolve-component-locale'

describe('resolveComponentLocale', () => {
  it.each([
    ['de', 'de', 'de'],
    ['en', 'en', 'en'],
    ['es', 'es', 'es'],
    ['fr', 'fr', 'fr'],
    ['it', 'it', 'it'],
    ['nl', 'nl', 'nl'],
    ['no', 'nb', 'nb'],
    ['pl', 'pl', 'pl'],
    ['sv', 'sv', 'sv']
  ])('maps the Studio language "%s" to antd "%s" and dayjs "%s"', (language, antdLocale, dayjsLocale) => {
    const componentLocale = resolveComponentLocale(language)

    expect(componentLocale.antd.locale).toBe(antdLocale)
    expect(componentLocale.dayjs.name).toBe(dayjsLocale)
  })

  it('resolves dayjs locale objects that can be registered on any dayjs instance', () => {
    ['de', 'en', 'es', 'fr', 'it', 'nl', 'no', 'pl', 'sv'].forEach((language) => {
      const { dayjs: dayjsLocale } = resolveComponentLocale(language)

      expect(dayjs('2026-12-22').locale(dayjsLocale).locale()).toBe(dayjsLocale.name)
    })
  })

  it('resolves the texts of the language', () => {
    const { antd, dayjs: dayjsLocale } = resolveComponentLocale('fr')

    expect(antd.Empty?.description).toBe('Aucune donnée')
    expect(dayjs('2026-12-22').locale(dayjsLocale).format('MMMM')).toBe('décembre')
  })

  it.each([
    ['de_AT', 'de'],
    ['fr-CA', 'fr'],
    ['FR', 'fr'],
    ['nb_NO', 'nb']
  ])('uses the language part of "%s"', (language, antdLocale) => {
    expect(resolveComponentLocale(language).antd.locale).toBe(antdLocale)
  })

  it.each([['ja'], ['pt_BR'], [''], [undefined], [null]])('falls back to English for %p', (language) => {
    const componentLocale = resolveComponentLocale(language)

    expect(componentLocale.antd.locale).toBe('en')
    expect(componentLocale.dayjs.name).toBe('en')
  })
})
