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
import { skipToken } from '@reduxjs/toolkit/query'
import { VideoEditable, type VideoEditableProps } from './video-editable'
import { type VideoValue } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/video/video'
import { RenderEditableOptionsContext, type RenderEditableOptions } from '@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/components/editables-renderer/render-editable-options-context'

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

jest.mock('./video-editable.styles', () => ({
  useStyles: () => ({
    styles: {
      wrapper: 'video-wrapper',
      editButton: 'edit-button',
      progressOverlay: 'progress-overlay',
      progressLabel: 'progress-label',
      errorMessage: 'error-message'
    }
  })
}))

jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: ({ onClick, disabled, title }: { onClick: () => void, disabled?: boolean, title: string }) => (
    <button
      disabled={ disabled }
      onClick={ onClick }
      type="button"
    >{title}</button>
  )
}))

jest.mock('@Pimcore/components/editable-empty-placeholder', () => ({
  EditableEmptyPlaceholder: ({ buttonText, text, onClick, disabled }: { buttonText: string, text: string, onClick: () => void, disabled?: boolean }) => (
    <div>
      <span>{text}</span>
      <button
        disabled={ disabled }
        onClick={ onClick }
        type="button"
      >{buttonText}</button>
    </div>
  )
}))

jest.mock('@Pimcore/components/spin/spin', () => ({
  Spin: () => <div data-testid="spin" />
}))

jest.mock('../editable-overlay/editable-overlay', () => ({
  EditableOverlay: ({ children, onOverwrite, isInherited }: { children?: React.ReactNode, onOverwrite?: () => void, isInherited?: boolean }) => (
    <div
      data-inherited={ String(isInherited) }
      data-testid="editable-overlay"
    >
      <button
        onClick={ onOverwrite }
        type="button"
      >overwrite</button>
      {children}
    </div>
  )
}))

const mockOpenModal = jest.fn()
let capturedModalOptions: Record<string, unknown> = {}
jest.mock('@Pimcore/modules/element/components/video-modal/hooks/use-video-modal', () => ({
  useVideoModal: (options: Record<string, unknown>) => {
    capturedModalOptions = options
    return { openModal: mockOpenModal }
  }
}))

const mockReloadIframe = jest.fn()
jest.mock('@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/hooks/use-document-editor', () => ({
  useDocumentEditor: () => ({ reloadIframe: mockReloadIframe })
}))

let thumbnailStatus: { status: string } | undefined
const mockThumbnailStatusQuery = jest.fn((..._args: unknown[]) => ({ data: thumbnailStatus }))
jest.mock('@Pimcore/modules/asset/asset-api-slice-enhanced', () => ({
  useAssetVideoThumbnailStatusQuery: (...args: unknown[]) => mockThumbnailStatusQuery(...args)
}))

const assetValue = (id: number): VideoValue => ({
  type: 'asset',
  data: { type: 'asset', id, fullPath: `/videos/${id}.mp4`, subtype: 'video' }
})

interface RenderOptions {
  html?: string
  context?: RenderEditableOptions
}

const renderEditable = (props: Partial<VideoEditableProps> = {}, { html = '', context }: RenderOptions = {}): { container: HTMLDivElement, rerenderEditable: (nextProps?: Partial<VideoEditableProps>) => void } => {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.appendChild(container)
  const containerRef = { current: container }

  const ui = (nextProps: Partial<VideoEditableProps>): React.JSX.Element => {
    const editable = (
      <VideoEditable
        containerRef={ containerRef }
        { ...nextProps }
      />
    )

    if (context === undefined) {
      return editable
    }

    return (
      <RenderEditableOptionsContext.Provider value={ context }>
        {editable}
      </RenderEditableOptionsContext.Provider>
    )
  }

  const { rerender } = render(ui(props))

  return {
    container,
    rerenderEditable: (nextProps = props) => { rerender(ui(nextProps)) }
  }
}

const EMPTY_MARKER = '<div class="pimcore_editable_video_empty"></div>'
const PROGRESS_MARKER = '<div class="pimcore_editable_video_progress"></div>'

describe('VideoEditable', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    thumbnailStatus = undefined
    capturedModalOptions = {}
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  describe('empty state', () => {
    it('renders the add-video placeholder into the empty marker and opens the modal without a value', () => {
      const { container } = renderEditable({}, { html: EMPTY_MARKER })

      const marker = container.querySelector<HTMLDivElement>('.pimcore_editable_video_empty')!
      expect(marker.className).toContain('studio-required-field-target')
      expect(screen.getByText('video.placeholder')).toBeInTheDocument()

      fireEvent.click(screen.getByText('video.add-video'))
      expect(mockOpenModal).toHaveBeenCalledWith(null)
    })

    it('disables the placeholder button and hands the disabled flag to the video modal', () => {
      renderEditable({ disabled: true }, { html: EMPTY_MARKER })

      expect(screen.getByText('video.add-video')).toBeDisabled()
      expect(capturedModalOptions.disabled).toBe(true)
    })

    it('treats an asset value without a positive id as empty', () => {
      renderEditable({ value: { type: 'asset', data: null } }, { html: EMPTY_MARKER })

      expect(screen.getByText('video.add-video')).toBeInTheDocument()
    })

    it.each([
      ['null data', null],
      ['whitespace-only data', '   ']
    ])('treats a youtube value with %s as empty', (_label, data) => {
      renderEditable({ value: { type: 'youtube', data } }, { html: EMPTY_MARKER })

      expect(screen.getByText('video.add-video')).toBeInTheDocument()
    })

    it('reports the current value on overwrite', () => {
      const onChange = jest.fn()
      renderEditable({ onChange, inherited: true }, { html: EMPTY_MARKER })

      expect(screen.getByTestId('editable-overlay')).toHaveAttribute('data-inherited', 'true')

      fireEvent.click(screen.getByText('overwrite'))
      expect(onChange).toHaveBeenCalledWith(null)
    })
  })

  describe('filled state', () => {
    it('wraps the rendered video and shows the edit overlay instead of the placeholder', () => {
      const value = assetValue(5)
      const { container } = renderEditable({ value }, { html: `${EMPTY_MARKER}<video></video>` })

      const wrapper = container.parentElement as HTMLDivElement
      expect(wrapper.className).toContain('video-wrapper')
      expect(wrapper.style.position).toBe('relative')

      expect(screen.queryByText('video.add-video')).not.toBeInTheDocument()

      fireEvent.click(screen.getByText('edit'))
      expect(mockOpenModal).toHaveBeenCalledWith(value)
    })

    it('counts a youtube value with a video id as filled', () => {
      renderEditable({ value: { type: 'youtube', data: 'dQw4w9WgXcQ' } }, { html: `${EMPTY_MARKER}<iframe></iframe>` })

      expect(screen.queryByText('video.add-video')).not.toBeInTheDocument()
      expect(screen.getByText('edit')).toBeInTheDocument()
    })
  })

  describe('progress and error markers', () => {
    it('renders the conversion-progress overlay into the progress marker', () => {
      const { container } = renderEditable({ value: assetValue(5) }, { html: PROGRESS_MARKER })

      const marker = container.querySelector<HTMLDivElement>('.pimcore_editable_video_progress')!
      expect(marker.style.position).toBe('relative')
      expect(screen.getByTestId('spin')).toBeInTheDocument()
      expect(screen.getByText('video.preview-in-progress')).toBeInTheDocument()
    })

    it('renders the edit overlay with the message from the error marker', () => {
      const { container } = renderEditable(
        { value: assetValue(5) },
        { html: '<div class="pimcore_editable_video_error" data-message="conversion failed"></div>' }
      )

      const marker = container.querySelector<HTMLDivElement>('.pimcore_editable_video_error')!
      expect(marker.style.position).toBe('relative')
      expect(screen.getByText('conversion failed')).toBeInTheDocument()

      fireEvent.click(screen.getByText('edit'))
      expect(mockOpenModal).toHaveBeenCalledWith(assetValue(5))
    })
  })

  describe('thumbnail polling', () => {
    it('skips polling while there is no progress marker', () => {
      renderEditable({ value: assetValue(5), thumbnailName: 'content' }, { html: EMPTY_MARKER })

      expect(mockThumbnailStatusQuery).toHaveBeenLastCalledWith(skipToken, expect.anything())
    })

    it('skips polling for an inline (unnamed) thumbnail configuration', () => {
      renderEditable({ value: assetValue(5) }, { html: PROGRESS_MARKER })

      expect(mockThumbnailStatusQuery).toHaveBeenLastCalledWith(skipToken, expect.anything())
    })

    it('polls the thumbnail status for a named thumbnail of a rendered asset', () => {
      renderEditable({ value: assetValue(5), thumbnailName: 'content' }, { html: PROGRESS_MARKER })

      expect(mockThumbnailStatusQuery).toHaveBeenLastCalledWith(
        { id: 5, thumbnailName: 'content' },
        expect.objectContaining({ pollingInterval: 5000, skipPollingIfUnfocused: true })
      )
    })

    it.each(['finished', 'error'])('reloads the iframe once when the conversion reports %s', (status) => {
      thumbnailStatus = { status }
      const { rerenderEditable } = renderEditable({ value: assetValue(5), thumbnailName: 'content' }, { html: PROGRESS_MARKER })

      expect(mockReloadIframe).toHaveBeenCalledTimes(1)

      thumbnailStatus = { status }
      rerenderEditable()
      expect(mockReloadIframe).toHaveBeenCalledTimes(1)
    })

    it('does not reload while the conversion is still running', () => {
      thumbnailStatus = { status: 'inProgress' }
      renderEditable({ value: assetValue(5), thumbnailName: 'content' }, { html: PROGRESS_MARKER })

      expect(mockReloadIframe).not.toHaveBeenCalled()
    })

    it('hands the reload to the owner when reloads are deferred', () => {
      thumbnailStatus = { status: 'finished' }
      const onReloadDeferred = jest.fn()
      renderEditable(
        { value: assetValue(5), thumbnailName: 'content' },
        { html: PROGRESS_MARKER, context: { deferReloadOnChange: true, onReloadDeferred } }
      )

      expect(onReloadDeferred).toHaveBeenCalledTimes(1)
      expect(mockReloadIframe).not.toHaveBeenCalled()
    })
  })
})
