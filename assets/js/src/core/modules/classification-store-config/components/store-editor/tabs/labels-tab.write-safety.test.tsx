/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// trackError runs for real and ends at this service, which needs the application shell's modal
// instance. Only the sink is replaced, so what is asserted is a reported error.
jest.mock('@Pimcore/modules/app/error-handler/services/error-modal-service', () => ({
  ErrorModalService: { setModalInstance: jest.fn(), showError: jest.fn() }
}))

// antd-style ships untranspiled ESM, which jest does not transform
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/modules/ant-design/hooks/use-css-component-hash', () => ({
  useCssComponentHash: () => ''
}))

// The grid styles reach antd-style directly, which needs the antd theme token
jest.mock('@Pimcore/components/grid/grid.styles', () => ({
  useStyles: () => ({ styles: { grid: 'grid', disabledGrid: 'disabled-grid', headerRow: 'header-row' } })
}))

// One `t` for the whole run, as the real hook hands back. A fresh function each call makes every
// memo that depends on it recompute every render, which hides a missing dependency rather than
// reporting it.
jest.mock('react-i18next', () => {
  const t = (key: string): string => key

  return {
    useTranslation: () => ({ t }),
    initReactI18next: { type: '3rdParty', init: () => {} }
  }
})

// The SDK barrels pull in the whole application down to untranspiled ESM; the grid reaches them
// through the shared components it is built from.
jest.mock('@sdk/components', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkComponentsMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)
jest.mock('@sdk/app', () => ({
  ...jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock,
  useInjection: () => ({ getDynamicType: () => undefined })
}))
jest.mock('@sdk/modules/element', () => ({}))

jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => <span /> }))

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({ getDynamicType: () => undefined })
}))

// The installation of this test has enabled these two.
jest.mock('@Pimcore/modules/classification-store-config/hooks/use-configured-languages', () => ({
  useConfiguredLanguages: () => ({ languages: ['en', 'de'], defaultLanguage: 'en' })
}))

// The real picker is antd's; a native select is the same contract and is readable from a test.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, value, onChange, placeholder, mode, ...rest }: any) => (
    <select
      aria-label={ rest['aria-label'] }
      multiple={ mode === 'multiple' }
      onChange={ (event) => {
        const picked = [...event.target.selectedOptions].map((option) => option.value)
        onChange(mode === 'multiple' ? picked : picked[0])
      } }
      value={ value ?? (mode === 'multiple' ? [] : '') }
    >
      {mode !== 'multiple' && <option value="">{placeholder}</option>}
      {(options ?? []).map((option: any) => (
        <option
          key={ option.value }
          value={ option.value }
        >
          {option.label}
        </option>
      ))}
    </select>
  )
}))

jest.mock('@Pimcore/components/content-layout/content-layout', () => ({
  ContentLayout: ({ children, renderTopBar }: any) => (
    <div>
      {renderTopBar}
      {children}
    </div>
  )
}))

jest.mock('@Pimcore/components/pagination/pagination', () => ({ Pagination: () => <div /> }))

jest.mock('@Pimcore/components/search-input/search-input', () => ({ SearchInput: () => <div /> }))

// The real cell resolves its renderer through the dynamic type registry. This stand-in shows the
// value, says whether the column declared itself editable, and reports an edit the way the
// registered input cell does.
jest.mock('@Pimcore/components/grid/columns/default-cell', () => jest.requireActual('./labels-tab.cell-stub'))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { screen, waitFor } from '@testing-library/react'
// eslint-disable-next-line import/first
import userEvent from '@testing-library/user-event'
// eslint-disable-next-line import/first
import {
  ADD_LANGUAGE,
  BATCH_URL,
  FIELD_PICKER,
  LANGUAGES_URL,
  WAIT_BUDGET,
  WRITE_URL,
  cell,
  editableCell,
  harness,
  installLabelsTabHarness,
  renderTab
} from './labels-tab.harness'

jest.setTimeout(60000)

installLabelsTabHarness()

/**
 * What the Localization grid must never do to a label the user did not touch.
 */
describe('writing a label', () => {
  /**
   * A cell is written as the whole (entity, language) pair, because the endpoint replaces that
   * language rather than merging into it. Before the page's labels are here the pair reads as
   * blank, so an edit made then would send the OTHER field empty and clear a stored label the
   * user never touched.
   */
  it('offers no editable cell until this page labels have arrived', async () => {
    let releaseBatch = (): void => {}
    const held = new Promise<void>((resolve) => { releaseBatch = () => { resolve() } })
    harness.holdBatch = held

    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)
    expect(screen.queryByLabelText('_de-11')).not.toBeInTheDocument()

    releaseBatch()
    await waitFor(() => { expect(screen.getByLabelText('_de-11')).toBeInTheDocument() }, WAIT_BUDGET)
    expect(harness.requests.some((request) => request.method === 'PUT')).toBe(false)
  })

  /**
   * Two cells of one (entity, language) committed in quick succession. The second write has to
   * carry what the first one is still saving: the payload replaces the language, so a second
   * request built from the last server answer would put the first edit back as it was.
   */
  it('builds a second write of one pair on the first, not on the answer it has not had yet', async () => {
    const user = userEvent.setup({ delay: null })
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    // the first write is held open, so the second is built while it is still in flight
    let releaseWrite = (): void => {}
    harness.holdWrite = new Promise<void>((resolve) => { releaseWrite = () => { resolve() } })

    await user.type(await editableCell('de', 11), 'G')
    await waitFor(() => {
      expect(harness.requests.filter((request) => request.method === 'PUT')).toHaveLength(1)
    }, WAIT_BUDGET)

    // the same pair again, now through the other field, before the first has answered
    await user.selectOptions(screen.getByLabelText(FIELD_PICKER), 'description')
    await user.type(await editableCell('de', 11), 'D')
    releaseWrite()

    await waitFor(() => {
      expect(harness.requests.filter((request) => request.method === 'PUT')).toHaveLength(2)
    }, WAIT_BUDGET)

    const second = harness.requests.filter((request) => request.method === 'PUT')[1]
    expect(JSON.parse(String(second.body))).toEqual({
      labels: [{ language: 'de', title: 'G', description: 'D' }]
    })
  })

  /**
   * The grid lays the cells it has saved over the server's answer, so a re-read alone cannot
   * change one the user has edited. Asking for the server's answer has to drop that overlay -
   * and must not drop the writes still in flight with it.
   */
  it('shows the server answer again when the user asks for it', async () => {
    const user = userEvent.setup({ delay: null })
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)
    await user.type(await editableCell('de', 11), 'G')
    await waitFor(() => {
      expect(harness.requests.filter((request) => request.method === 'PUT')).toHaveLength(1)
    }, WAIT_BUDGET)
    expect((await editableCell('de', 11)).value).toBe('G')

    // somebody else has written something different since
    harness.batchItems = [
      { entityType: 'key', entityId: 11, labels: [{ language: 'de', title: 'Gewicht', description: '' }] },
      { entityType: 'key', entityId: 12, labels: [] }
    ]

    await user.click(screen.getByLabelText('refresh'))

    await waitFor(async () => {
      expect((await editableCell('de', 11)).value).toBe('Gewicht')
    }, WAIT_BUDGET)
  })

  /**
   * A write that has answered is the server's business, not the grid's. Asking for the server's
   * answer and then editing the OTHER field of that same pair has to send what the refresh
   * brought: carrying the sent pair forward would put this grid's older title back over the one
   * somebody else has written since.
   */
  it('builds a later write of a saved pair on the refreshed answer, not on the one it sent', async () => {
    const user = userEvent.setup({ delay: null })
    const writes = (): typeof harness.requests => harness.requests.filter((request) => request.method === 'PUT')

    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)
    await user.type(await editableCell('de', 11), 'G')
    await waitFor(() => { expect(writes()).toHaveLength(1) }, WAIT_BUDGET)

    // somebody else has written that title since, and the user asks for the server's answer
    harness.batchItems = [
      { entityType: 'key', entityId: 11, labels: [{ language: 'de', title: 'Gewicht', description: '' }] },
      { entityType: 'key', entityId: 12, labels: [] }
    ]

    await user.click(screen.getByLabelText('refresh'))
    await waitFor(async () => {
      expect((await editableCell('de', 11)).value).toBe('Gewicht')
    }, WAIT_BUDGET)

    // the other field of the same pair, which carries the title along
    await user.selectOptions(screen.getByLabelText(FIELD_PICKER), 'description')
    await user.type(await editableCell('de', 11), 'D')
    await waitFor(() => { expect(writes()).toHaveLength(2) }, WAIT_BUDGET)

    expect(JSON.parse(String(writes()[1].body))).toEqual({
      labels: [{ language: 'de', title: 'Gewicht', description: 'D' }]
    })
  })
})
