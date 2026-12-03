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

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => {} }
}))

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
jest.mock('@Pimcore/components/grid/columns/default-cell', () => ({
  DefaultCell: (props: any) => {
    if (props.column.columnDef.meta?.editable !== true) {
      return <span data-testid={ `ro-${String(props.column.id)}` }>{String(props.getValue() ?? '')}</span>
    }

    return (
      <input
        aria-label={ `${String(props.column.id)}-${String(props.row.original.rowId)}` }
        onChange={ (event: { target: { value: string } }) => {
          props.table.options.meta.onUpdateCellData({
            rowIndex: props.row.index,
            columnId: props.column.id,
            value: event.target.value,
            rowData: props.row.original
          })
        } }
        value={ String(props.getValue() ?? '') }
      />
    )
  }
}))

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

describe('a store that holds no label at all', () => {
  /**
   * The blocker, and the reason the screen was rebuilt: five of seven stores on the demo hold no
   * label. The old screen answered such a store with "no language to translate from" and nothing
   * else.
   */
  it('still draws a row per entity, with the entity own text, and a cell per language', async () => {
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    expect(screen.getByText('colour')).toBeInTheDocument()
    expect(screen.getByText('Weight')).toBeInTheDocument()

    expect((await editableCell('en', 11)).value).toBe('')
    expect(cell('de', 11).value).toBe('')
    expect(cell('en', 12).value).toBe('')
    expect(cell('de', 12).value).toBe('')
  })

  it('opens on the languages the installation enabled and on nothing else', async () => {
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    expect(screen.queryByLabelText('_fr-11')).not.toBeInTheDocument()
  })

  it('writes the language of the cell and nothing else', async () => {
    const user = userEvent.setup({ delay: null })
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)
    await user.type(await editableCell('de', 11), 'G')

    await waitFor(() => {
      expect(harness.requests.some((request) => request.method === 'PUT')).toBe(true)
    }, WAIT_BUDGET)

    const write = harness.requests.find((request) => request.method === 'PUT')!
    expect(write.url).toBe(WRITE_URL)
    expect(JSON.parse(String(write.body))).toEqual({
      labels: [{ language: 'de', title: 'G', description: '' }]
    })
  })

  it('reads the labels of the whole page in one request rather than one per row', async () => {
    renderTab()

    await waitFor(() => { expect(screen.getByText('weight')).toBeInTheDocument() }, WAIT_BUDGET)

    const batchReads = harness.requests.filter((request) => request.url.startsWith(BATCH_URL))
    expect(batchReads).toHaveLength(1)
    expect(batchReads[0].url).toContain('entityIds=11%2C12')
    expect(harness.requests.filter((request) => /\/labels\/key\/\d+$/.test(request.url))).toHaveLength(0)
  })
})
