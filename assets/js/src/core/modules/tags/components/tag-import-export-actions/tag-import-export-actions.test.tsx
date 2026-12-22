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
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const TAGS_PATH = '/pimcore-studio/api/tags'
const EXPORT = 'export'
const IMPORT = 'import'
const IMPORT_MODAL = 'import-modal'

const dispatch = jest.fn()
const success = jest.fn()

// antd-style ships untranspiled ESM, which jest does not transform.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: () => '', theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))

jest.mock('@Pimcore/app/api/pimcore/route', () => ({ getPrefix: () => '/pimcore-studio/api' }))

jest.mock('@Pimcore/app/store', () => ({
  useAppDispatch: () => dispatch,
  injectSliceWithState: jest.fn()
}))

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/tags/tags-api-slice-enhanced', () => ({
  api: { util: { invalidateTags: (tags: unknown) => ({ type: 'api/invalidateTags', payload: tags }) } }
}))

// The Editor contexts the shared module also reads; their providers drag the whole app in.
jest.mock('@Pimcore/modules/field-definitions/components/editor/settings-provider', () => ({
  useSettings: () => ({})
}))

jest.mock('@Pimcore/modules/field-definitions/components/editor/items/provider', () => ({
  useItems: () => ({})
}))

jest.mock('@Pimcore/modules/field-definitions/components/editor/items/detail/refresh-provider', () => ({
  useRefresh: () => ({ refreshLayout: jest.fn() })
}))

jest.mock('@Pimcore/modules/app/utils/download', () => ({
  downloadFile: jest.fn()
}))

// The real modal pulls antd's untranspiled ESM and an axios upload.
jest.mock('@Pimcore/components/import-modal/import-modal', () => ({
  ImportModal: ({ action, description, onUploadSuccess, title }: any) => (
    <button
      data-action={ action }
      data-description={ description }
      data-testid="import-modal"
      data-title={ title }
      onClick={ () => { onUploadSuccess({ created: 2, existing: 5 }) } }
    >
      upload
    </button>
  )
}))

jest.mock('@sdk/components', () => ({
  ButtonGroup: ({ items }: any) => <div data-testid="button-group">{items}</div>,
  Dropdown: ({ children }: any) => <div data-testid="dropdown">{children}</div>,
  Icon: ({ value }: any) => <i>{value}</i>,
  IconTextButton: ({ children, onClick }: any) => <button onClick={ onClick }>{children}</button>,
  useMessage: () => ({ success })
}))

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const { TagImportExportActions } = jest.requireActual('./tag-import-export-actions')

describe('TagImportExportActions', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    dispatch.mockClear()
    success.mockClear()
    globalThis.fetch = jest.fn(async () => new Response('{}', { status: 200 })) as unknown as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('shows export and import as buttons of their own, not behind the More menu', () => {
    render(<TagImportExportActions />)

    expect(screen.getByTestId('button-group')).toBeInTheDocument()
    expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument()
    expect(screen.getByText(EXPORT)).toBeInTheDocument()
    expect(screen.getByText(IMPORT)).toBeInTheDocument()
  })

  it('downloads the whole tag tree from the tag export endpoint', async () => {
    render(<TagImportExportActions />)

    fireEvent.click(screen.getByText(EXPORT))

    await waitFor(() => { expect(globalThis.fetch).toHaveBeenCalledWith(`${TAGS_PATH}/export`) })
  })

  it('uploads the import to the tag import endpoint under the tag import title', () => {
    render(<TagImportExportActions />)

    expect(screen.getByTestId(IMPORT_MODAL)).toHaveAttribute('data-action', `${TAGS_PATH}/import`)
    expect(screen.getByTestId(IMPORT_MODAL)).toHaveAttribute('data-title', 'tag-configuration.import.title')
  })

  it('says in the import dialog what happens to the existing tags', () => {
    render(<TagImportExportActions />)

    expect(screen.getByTestId(IMPORT_MODAL)).toHaveAttribute('data-description', 'tag-configuration.import.description')
  })

  it('reports the import and reloads the tag tree after it', () => {
    render(<TagImportExportActions />)

    fireEvent.click(screen.getByTestId(IMPORT_MODAL))

    expect(success).toHaveBeenCalledWith('tag-configuration.import.success')
    expect(dispatch).toHaveBeenCalledWith({ type: 'api/invalidateTags', payload: ['AVAILABLE_TAGS'] })
  })
})
