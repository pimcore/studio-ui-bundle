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

jest.mock('./preview-view', () => ({
  PreviewView: ({ src }: { src: string }) => (
    <div
      data-src={ src }
      data-testid="audio-preview"
    />
  )
}))

jest.mock('@Pimcore/components/content/content', () => ({
  Content: () => <div data-testid="loading" />
}))

jest.mock('@Pimcore/components/content-layout/content-layout', () => ({
  ContentLayout: ({ children }: { children: React.ReactNode }) => <div>{ children }</div>
}))

jest.mock('@Pimcore/app/api/pimcore/route', () => ({
  getPrefix: () => '/pimcore-studio/api'
}))

const useAssetDraft = jest.fn()
jest.mock('@Pimcore/modules/asset/hooks/use-asset-draft', () => ({
  useAssetDraft: (...args: unknown[]) => useAssetDraft(...args)
}))

const fetchBlobWithPolling = jest.fn()
jest.mock('@Pimcore/utils/polling-helper', () => ({
  fetchBlobWithPolling: (...args: unknown[]) => fetchBlobWithPolling(...args)
}))

const { AssetContext } = jest.requireActual('@Pimcore/modules/asset/asset-provider')
const { PreviewContainer } = jest.requireActual('./preview-container')

const renderContainer = (): ReturnType<typeof render> => render(
  <AssetContext.Provider value={ { id: 42 } }>
    <PreviewContainer />
  </AssetContext.Provider>
)

const resolveBlobOnFetch = (): void => {
  fetchBlobWithPolling.mockImplementation(async ({ onSuccess }: { onSuccess: (blob: Blob) => void }) => {
    onSuccess(new Blob(['audio'], { type: 'audio/mpeg' }))
  })
}

describe('audio PreviewContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAssetDraft.mockReturnValue({ isLoading: false })
    global.URL.createObjectURL = jest.fn(() => 'blob:audio')
    global.URL.revokeObjectURL = jest.fn()
  })

  it('shows the loading state and does not fetch while the asset draft is loading', () => {
    useAssetDraft.mockReturnValue({ isLoading: true })

    renderContainer()

    expect(screen.getByTestId('loading')).toBeInTheDocument()
    expect(fetchBlobWithPolling).not.toHaveBeenCalled()
  })

  it('fetches the audio through the studio api instead of the public asset path', () => {
    fetchBlobWithPolling.mockResolvedValue(undefined)

    renderContainer()

    expect(fetchBlobWithPolling).toHaveBeenCalledTimes(1)
    expect(fetchBlobWithPolling).toHaveBeenCalledWith(expect.objectContaining({
      url: '/pimcore-studio/api/assets/42/download'
    }))
  })

  it('shows the loading state until the audio has been fetched', () => {
    fetchBlobWithPolling.mockReturnValue(new Promise(() => {}))

    renderContainer()

    expect(screen.getByTestId('loading')).toBeInTheDocument()
    expect(screen.queryByTestId('audio-preview')).not.toBeInTheDocument()
  })

  it('passes an object url of the fetched blob to the preview', async () => {
    resolveBlobOnFetch()

    renderContainer()

    expect(await screen.findByTestId('audio-preview')).toHaveAttribute('data-src', 'blob:audio')
    expect(global.URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
  })

  it('revokes the object url on unmount', async () => {
    resolveBlobOnFetch()

    const { unmount } = renderContainer()
    await screen.findByTestId('audio-preview')

    unmount()

    expect(global.URL.revokeObjectURL).toHaveBeenCalledWith('blob:audio')
  })

  it('ignores a blob that arrives after unmount', async () => {
    let deliverBlob: (blob: Blob) => void = () => {}
    fetchBlobWithPolling.mockImplementation(async ({ onSuccess }: { onSuccess: (blob: Blob) => void }) => {
      deliverBlob = onSuccess
    })

    const { unmount } = renderContainer()
    unmount()

    act(() => {
      deliverBlob(new Blob(['audio'], { type: 'audio/mpeg' }))
    })

    expect(global.URL.createObjectURL).not.toHaveBeenCalled()
    expect(global.URL.revokeObjectURL).not.toHaveBeenCalled()
  })
})
