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
import { DatePicker, Empty } from 'antd'
import dayjs from 'dayjs'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { LocaleProvider } from './locale-provider'
import { registerDayjsLocaleSync } from './sync-dayjs-locale'

// A component of its own, so the date is formatted while the provider's children render
const Month = (): React.JSX.Element => <span data-testid="month">{dayjs('2026-12-22').format('MMMM')}</span>

const renderBuiltInTexts = (): void => {
  render(
    <LocaleProvider>
      <Empty />
      <DatePicker />
      <Month />
    </LocaleProvider>
  )
}

const getEmptyText = (): string | null | undefined => document.querySelector('.ant-empty-description')?.textContent

describe('LocaleProvider', () => {
  beforeAll(async () => {
    registerDayjsLocaleSync(i18n)
    await i18n.use(initReactI18next).init({ lng: 'en', fallbackLng: 'en', resources: {} })
  })

  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage('en')
    })
  })

  it('keeps the English built-in texts for an English user', () => {
    renderBuiltInTexts()

    expect(getEmptyText()).toBe('No data')
    expect(screen.getByPlaceholderText('Select date')).toBeInTheDocument()
    expect(screen.getByTestId('month')).toHaveTextContent('December')
  })

  it('uses the built-in texts of the user language', async () => {
    await act(async () => {
      await i18n.changeLanguage('fr')
    })

    renderBuiltInTexts()

    expect(getEmptyText()).toBe('Aucune donnée')
    expect(screen.getByPlaceholderText('Sélectionner une date')).toBeInTheDocument()
    expect(screen.getByTestId('month')).toHaveTextContent('décembre')
  })

  it('follows a language change while mounted', async () => {
    renderBuiltInTexts()

    expect(getEmptyText()).toBe('No data')

    await act(async () => {
      await i18n.changeLanguage('de')
    })

    expect(getEmptyText()).toBe('Keine Daten')
    expect(screen.getByPlaceholderText('Datum auswählen')).toBeInTheDocument()
    expect(dayjs.locale()).toBe('de')
  })

  it('falls back to English for a language without built-in texts', async () => {
    await act(async () => {
      await i18n.changeLanguage('ja')
    })

    renderBuiltInTexts()

    expect(getEmptyText()).toBe('No data')
    expect(dayjs.locale()).toBe('en')
  })
})
