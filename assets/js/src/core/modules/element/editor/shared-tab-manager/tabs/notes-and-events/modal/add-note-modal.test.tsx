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
import { type ApiError } from '@Pimcore/modules/app/error-handler'
import { AddNoteModal } from './add-note-modal'

const resetFields = jest.fn()
const createNote = jest.fn()
const trackError = jest.fn()
const setOpen = jest.fn()
const refetchNotes = jest.fn()

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/notes-and-events/notes-and-events-api-slice-enhanced', () => ({
  useNoteElementCreateMutation: () => [createNote, { isLoading: false }]
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => { trackError(error) },
  ApiError: jest.requireActual('@Pimcore/modules/app/error-handler/classes/api-error').default
}))

jest.mock('@Pimcore/components/modal/modal', () => ({
  Modal: ({ children }: any) => <div>{children}</div>
}))

// The form's fields are not under test; submitting it hands the entered values to the create flow
jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/notes-and-events/form/add-note-form', () => ({
  AddNoteForm: ({ onFinish }: any) => (
    <>
      <button onClick={ () => onFinish({ type: 'info', title: 'a title', description: 'a text' }) }>submit</button>
      <button onClick={ () => onFinish({ title: 'a title' }) }>submit title only</button>
    </>
  )
}))

jest.mock('@sdk/components', () => ({
  Form: { useForm: () => [{ resetFields, submit: jest.fn() }] }
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

describe('AddNoteModal', () => {
  const renderModal = (): void => {
    render(
      <AddNoteModal
        elementId={ 7 }
        elementType="data-object"
        open
        refetchNotes={ refetchNotes }
        setOpen={ setOpen }
      />
    )
    fireEvent.click(screen.getByText('submit'))
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows the error and keeps the dialog with its values when saving fails', async () => {
    const message = 'The note could not be saved'
    // RTK Query resolves with `error` instead of rejecting
    createNote.mockResolvedValue({
      error: { status: 500, data: { message, errorKey: 'error_something_generic_went_wrong' } }
    })

    renderModal()

    await waitFor(() => { expect(trackError).toHaveBeenCalledTimes(1) })

    expect((trackError.mock.calls[0][0] as ApiError).getContent()).toBe(message)
    expect(setOpen).not.toHaveBeenCalled()
    expect(resetFields).not.toHaveBeenCalled()
    expect(refetchNotes).not.toHaveBeenCalled()
  })

  it('refetches the notes, closes the dialog and resets the form when saving succeeds', async () => {
    createNote.mockResolvedValue({ data: { id: 1 } })

    renderModal()

    await waitFor(() => { expect(resetFields).toHaveBeenCalled() })

    expect(createNote).toHaveBeenCalledWith({
      elementType: 'data-object',
      id: 7,
      createNote: { type: 'info', title: 'a title', description: 'a text' }
    })
    expect(refetchNotes).toHaveBeenCalled()
    expect(setOpen).toHaveBeenCalledWith(false)
    expect(trackError).not.toHaveBeenCalled()
  })

  it('sends empty type and description when they were left out', async () => {
    createNote.mockResolvedValue({ data: { id: 1 } })

    render(
      <AddNoteModal
        elementId={ 7 }
        elementType="data-object"
        open
        refetchNotes={ refetchNotes }
        setOpen={ setOpen }
      />
    )
    fireEvent.click(screen.getByText('submit title only'))

    await waitFor(() => { expect(createNote).toHaveBeenCalled() })

    expect(createNote.mock.calls[0][0].createNote).toEqual({ type: '', title: 'a title', description: '' })
  })
})
