/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { isUndefined } from 'lodash'
import { EditorToolbarSaveButtons } from './save-buttons'

interface MockPermissions {
  save?: boolean
  publish?: boolean
}

interface MockDocument {
  type: string
  published: boolean
  changes?: Record<string, unknown>
  permissions: MockPermissions
  draftData?: { isAutoSave?: boolean }
}

const mockSave = jest.fn(async (_task?: string, onFinish?: () => void) => {
  onFinish?.()
})
const mockPublishDraft = jest.fn()
const mockRemoveTrackedChanges = jest.fn()
const mockValidateRequiredFields = jest.fn((): { isValid: boolean, requiredFields: string[] } => ({ isValid: true, requiredFields: [] }))
const mockShowValidationErrorModal = jest.fn()
const mockMessageSuccess = jest.fn(async () => {})
const mockMessageError = jest.fn(async () => {})
const mockTrackError = jest.fn()
const mockKeyBindings = new Map<string, () => Promise<void>>()
const taskManagerErrorCallbacks: Array<(error: unknown, task: string) => void> = []

let mockDocument: MockDocument
let mockSaveState = { isLoading: false, isSuccess: false, isError: false, error: undefined as unknown }
let mockSchedulesState = { isLoading: false, isSuccess: false, isError: false, error: undefined as unknown }

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// antd-style is untranspiled ESM that jest cannot parse — every `.styles.ts` in the render tree goes
// through this factory, so stub it once instead of mocking each styled component.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: (...classNames: unknown[]) => classNames.filter(Boolean).join(' '), theme: {} })
}))

jest.mock('@Pimcore/components/button-group/button-group', () => ({
  ButtonGroup: ({ items }: { items: React.ReactNode[] }) => (
    <div>
      {items.map((item, index) => <React.Fragment key={ index }>{item}</React.Fragment>)}
    </div>
  )
}))

jest.mock('@sdk/components', () => ({
  Button: ({ children, disabled, onClick }: { children: React.ReactNode, disabled?: boolean, onClick?: () => void }) => (
    <button
      disabled={ disabled }
      onClick={ onClick }
      type="button"
    >
      {children}
    </button>
  )
}))

// The dropdown menu items carry the delete-draft action; render them as buttons so the
// tests can assert their presence and behavior without antd.
jest.mock('@Pimcore/components/dropdown/dropdown', () => ({
  Dropdown: ({ children, menu }: { children: React.ReactNode, menu: { items: Array<{ key: string, label: string, onClick: () => void }> } }) => (
    <>
      {menu.items.map((item) => (
        <button
          key={ item.key }
          onClick={ item.onClick }
          type="button"
        >
          {item.label}
        </button>
      ))}
      {children}
    </>
  )
}))

jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: () => null
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: () => null
}))

jest.mock('@Pimcore/components/spin/spin', () => ({
  Spin: () => null
}))

jest.mock('@Pimcore/components/tooltip/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>
}))

jest.mock('@Pimcore/modules/element/editor/shared-components/unpublished-label/unpublished-label', () => ({
  UnpublishedLabel: () => null
}))

jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ success: mockMessageSuccess, error: mockMessageError })
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => { mockTrackError(error) },
  ApiError: class ApiError extends Error {
    constructor (public readonly apiError: unknown) {
      super('ApiError')
    }
  }
}))

jest.mock('@Pimcore/modules/element/actions/delete-draft/use-delete-draft', () => ({
  useDeleteDraft: () => ({ deleteDraft: jest.fn(), isLoading: false, buttonText: 'delete-draft' })
}))

jest.mock('@Pimcore/modules/document/actions/save/use-save', () => ({
  SaveTaskType: {
    Version: 'version',
    AutoSave: 'autoSave',
    Publish: 'publish',
    Save: 'save',
    Unpublish: 'unpublish'
  },
  useSave: () => ({ save: mockSave, ...mockSaveState })
}))

jest.mock('@Pimcore/modules/document/document-provider', () => ({
  DocumentContext: jest.requireActual('react').createContext({ id: 1 })
}))

jest.mock('@Pimcore/modules/document/hooks/use-document-draft', () => ({
  useDocumentDraft: () => ({
    document: mockDocument,
    removeTrackedChanges: mockRemoveTrackedChanges,
    publishDraft: mockPublishDraft
  })
}))

jest.mock('@Pimcore/modules/document/hooks/use-document-save-task', () => ({
  useDocumentSaveTask: () => ({ isAutoSaveLoading: false, runningTask: undefined })
}))

jest.mock('@Pimcore/modules/document/hooks/use-required-fields-validation', () => ({
  useRequiredFieldsValidation: () => ({
    validateRequiredFields: mockValidateRequiredFields,
    showValidationErrorModal: mockShowValidationErrorModal
  })
}))

jest.mock('@Pimcore/modules/document/services', () => ({
  DocumentSaveTaskManager: {
    getInstance: () => ({
      onErrorChange: (callback: (error: unknown, task: string) => void) => {
        taskManagerErrorCallbacks.push(callback)
        return () => {}
      }
    })
  }
}))

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/schedule/hooks/use-save-schedules', () => ({
  useSaveSchedules: () => ({
    saveSchedules: jest.fn(async () => true),
    ...mockSchedulesState
  })
}))

jest.mock('./use-saved-task', () => ({
  useSavedTask: () => null,
  isSaveAccepted: () => true
}))

jest.mock('@Pimcore/modules/app/hook/use-handle-keybindings', () => ({
  useHandleKeyBindings: (callback: () => Promise<void>, actionName: string) => {
    mockKeyBindings.set(actionName, callback)
  }
}))

const createDocument = (overrides: Partial<MockDocument> = {}): MockDocument => ({
  type: 'page',
  published: true,
  changes: {},
  permissions: { save: true, publish: true },
  ...overrides
})

const triggerKeyBinding = async (actionName: string): Promise<void> => {
  const callback = mockKeyBindings.get(actionName)

  if (isUndefined(callback)) {
    throw new Error(`No key binding registered for "${actionName}"`)
  }

  await callback()
}

const buttonLabels = (): string[] => screen.queryAllByRole('button').map((button) => button.textContent ?? '')

const savedTasks = (): string[] => mockSave.mock.calls.map(([task]) => task ?? '')

describe('EditorToolbarSaveButtons', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockKeyBindings.clear()
    taskManagerErrorCallbacks.length = 0
    mockSaveState = { isLoading: false, isSuccess: false, isError: false, error: undefined }
    mockSchedulesState = { isLoading: false, isSuccess: false, isError: false, error: undefined }
    mockValidateRequiredFields.mockReturnValue({ isValid: true, requiredFields: [] })
  })

  describe('button visibility', () => {
    it('shows only a plain save button for a folder, even with full permissions and a draft', () => {
      mockDocument = createDocument({ type: 'folder', draftData: {} })

      render(<EditorToolbarSaveButtons />)

      expect(buttonLabels()).toEqual(['toolbar.save'])
    })

    it('shows save draft and save and publish for a published document with full permissions', () => {
      mockDocument = createDocument({ published: true })

      render(<EditorToolbarSaveButtons />)

      expect(buttonLabels()).toEqual(['toolbar.save-draft', 'toolbar.save-and-publish'])
    })

    it('does not offer save and publish when publishing is denied', () => {
      mockDocument = createDocument({ permissions: { save: true, publish: false } })

      render(<EditorToolbarSaveButtons />)

      expect(buttonLabels()).toEqual(['toolbar.save-draft'])
    })

    it('does not offer save draft or draft actions when saving is denied', () => {
      mockDocument = createDocument({ permissions: { save: false, publish: true }, draftData: {} })

      render(<EditorToolbarSaveButtons />)

      expect(buttonLabels()).toEqual(['toolbar.save-and-publish'])
    })

    it('offers the delete draft action only while a draft exists', () => {
      mockDocument = createDocument({ draftData: {} })
      const { unmount } = render(<EditorToolbarSaveButtons />)
      expect(buttonLabels()).toContain('delete-draft')
      unmount()

      mockDocument = createDocument()
      render(<EditorToolbarSaveButtons />)
      expect(buttonLabels()).not.toContain('delete-draft')
    })
  })

  describe('save task selection', () => {
    it('saves a version when the draft of a published document is saved', async () => {
      mockDocument = createDocument({ published: true })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-draft'))

      await waitFor(() => { expect(savedTasks()).toEqual(['version']) })
    })

    it('runs a plain save when the draft of an unpublished document is saved', async () => {
      mockDocument = createDocument({ published: false })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-draft'))

      await waitFor(() => { expect(savedTasks()).toEqual(['save']) })
    })

    it('runs a plain save for a folder', async () => {
      mockDocument = createDocument({ type: 'folder' })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save'))

      await waitFor(() => { expect(savedTasks()).toEqual(['save']) })
    })

    it('does not start a save while the document has no tracked changes', async () => {
      mockDocument = createDocument({ changes: undefined })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-and-publish'))

      await waitFor(() => { expect(mockSave).not.toHaveBeenCalled() })
      expect(mockValidateRequiredFields).not.toHaveBeenCalled()
    })
  })

  describe('publishing', () => {
    it('publishes and promotes the draft of an unpublished document', async () => {
      mockDocument = createDocument({ published: false })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-and-publish'))

      await waitFor(() => { expect(savedTasks()).toEqual(['publish']) })
      expect(mockPublishDraft).toHaveBeenCalled()
    })

    it('does not promote a draft when the document is already published', async () => {
      mockDocument = createDocument({ published: true })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-and-publish'))

      await waitFor(() => { expect(savedTasks()).toEqual(['publish']) })
      expect(mockPublishDraft).not.toHaveBeenCalled()
    })

    it('blocks publishing and lists the missing fields when required fields are empty', async () => {
      mockDocument = createDocument()
      mockValidateRequiredFields.mockReturnValue({ isValid: false, requiredFields: ['headline', 'content'] })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-and-publish'))

      await waitFor(() => {
        expect(mockShowValidationErrorModal).toHaveBeenCalledWith(['headline', 'content'])
      })
      expect(mockSave).not.toHaveBeenCalled()
    })

    it('does not run the required fields validation for a draft save', async () => {
      mockDocument = createDocument({ published: true })
      mockValidateRequiredFields.mockReturnValue({ isValid: false, requiredFields: ['headline'] })

      render(<EditorToolbarSaveButtons />)
      fireEvent.click(screen.getByText('toolbar.save-draft'))

      await waitFor(() => { expect(savedTasks()).toEqual(['version']) })
      expect(mockValidateRequiredFields).not.toHaveBeenCalled()
    })
  })

  describe('keyboard shortcuts', () => {
    it('publishes a published document via the save shortcut when publishing is allowed', async () => {
      mockDocument = createDocument({ published: true })

      render(<EditorToolbarSaveButtons />)
      await triggerKeyBinding('save')

      expect(savedTasks()).toEqual(['publish'])
    })

    it('saves an unpublished document via the save shortcut without publishing it', async () => {
      mockDocument = createDocument({ published: false })

      render(<EditorToolbarSaveButtons />)
      await triggerKeyBinding('save')

      expect(savedTasks()).toEqual(['save'])
    })

    it('runs a plain save for a folder via the save shortcut', async () => {
      mockDocument = createDocument({ type: 'folder' })

      render(<EditorToolbarSaveButtons />)
      await triggerKeyBinding('save')

      expect(savedTasks()).toEqual(['save'])
    })

    it('publishes and promotes the draft of an unpublished document via the publish shortcut', async () => {
      mockDocument = createDocument({ published: false })

      render(<EditorToolbarSaveButtons />)
      await triggerKeyBinding('publish')

      expect(savedTasks()).toEqual(['publish'])
      expect(mockPublishDraft).toHaveBeenCalled()
    })

    it('ignores the publish shortcut when publishing is denied', async () => {
      mockDocument = createDocument({ permissions: { save: true, publish: false } })

      render(<EditorToolbarSaveButtons />)
      await triggerKeyBinding('publish')

      expect(mockSave).not.toHaveBeenCalled()
    })
  })

  describe('save feedback', () => {
    it('confirms the save and clears the tracked changes once document and schedules are saved', async () => {
      mockDocument = createDocument()
      mockSaveState = { ...mockSaveState, isSuccess: true }
      mockSchedulesState = { ...mockSchedulesState, isSuccess: true }

      render(<EditorToolbarSaveButtons />)

      await waitFor(() => { expect(mockMessageSuccess).toHaveBeenCalledWith('save-success') })
      expect(mockRemoveTrackedChanges).toHaveBeenCalled()
    })

    it('withholds the confirmation while the schedules are not saved yet', async () => {
      mockDocument = createDocument()
      mockSaveState = { ...mockSaveState, isSuccess: true }

      render(<EditorToolbarSaveButtons />)

      await waitFor(() => { expect(mockRemoveTrackedChanges).not.toHaveBeenCalled() })
      expect(mockMessageSuccess).not.toHaveBeenCalled()
    })

    it('tracks a failed save as an api error', () => {
      mockDocument = createDocument()
      mockSaveState = { ...mockSaveState, isError: true, error: { status: 500 } }

      render(<EditorToolbarSaveButtons />)

      expect(mockTrackError).toHaveBeenCalledTimes(1)
    })

    it('shows an error message when an auto save fails', () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
      mockDocument = createDocument()

      render(<EditorToolbarSaveButtons />)
      taskManagerErrorCallbacks.forEach((callback) => { callback(new Error('boom'), 'autoSave') })

      expect(mockMessageError).toHaveBeenCalledWith('auto-save-failed')
      consoleError.mockRestore()
    })

    it('does not show the auto save error message for a failed manual save', () => {
      mockDocument = createDocument()

      render(<EditorToolbarSaveButtons />)
      taskManagerErrorCallbacks.forEach((callback) => { callback(new Error('boom'), 'publish') })

      expect(mockMessageError).not.toHaveBeenCalled()
    })
  })
})
