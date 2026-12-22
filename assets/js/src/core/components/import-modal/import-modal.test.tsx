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
import { fireEvent, render, screen } from '@testing-library/react'

const DESCRIPTION = 'Existing tags stay as they are.'
const DESCRIPTION_TEST_ID = 'description'
const FILE_NAME = 'tags_export.json'

jest.mock('@sdk/components', () => ({
  Box: ({ children }: any) => <div data-testid="description">{children}</div>,
  Button: ({ children }: any) => <button>{children}</button>,
  Flex: ({ children }: any) => <div>{children}</div>,
  IconTextButton: ({ children }: any) => <button>{children}</button>,
  Modal: ({ children, footer }: any) => <div>{children}{footer}</div>,
  ModalFooter: ({ children }: any) => <div>{children}</div>,
  Text: ({ children }: any) => <span>{children}</span>,
  useMessage: () => ({ success: jest.fn() })
}))

// The real one posts with axios; nothing is uploaded here.
jest.mock('./hooks/use-file-upload', () => {
  const upload = { fileUploadStates: {}, isUploading: false, loading: false, resetUploadState: jest.fn() }

  return { useFileUpload: () => upload }
})

// The real one reads the settings, which drag the whole app in.
jest.mock('./hooks/use-file-validation', () => ({ useFileValidation: () => () => true }))

jest.mock('./components/file-drop-zone/file-drop-zone', () => ({
  FileDropZone: () => <div data-testid="drop-zone" />
}))

jest.mock('./components/selected-file-view/selected-file-view', () => ({
  SelectedFileView: ({ file }: any) => <div>{file.name}</div>
}))

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const { ImportModal } = jest.requireActual('./import-modal')

describe('ImportModal', () => {
  it('shows the description before and after a file is chosen', () => {
    render(
      <ImportModal
        action="/import"
        description={ DESCRIPTION }
        open
      />
    )

    expect(screen.getByTestId('drop-zone')).toBeInTheDocument()
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('import-modal.browse-files'), {
      target: { files: [new File(['{}'], FILE_NAME)] }
    })

    expect(screen.getByText(FILE_NAME)).toBeInTheDocument()
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument()
  })

  it('leaves no gap for a description that is not given', () => {
    render(
      <ImportModal
        action="/import"
        open
      />
    )

    expect(screen.queryByTestId(DESCRIPTION_TEST_ID)).not.toBeInTheDocument()
  })
})
