/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type LinkValue } from '../link'
import { convertFromInternalLinkValue, convertToInternalLinkValue, convertType, type InternalLinkValue } from './link-value-converter'

const attributes = {
  text: 'Read more',
  target: '_blank',
  parameters: 'a=1',
  anchor: 'top',
  title: 'Title',
  accesskey: 'r',
  rel: 'nofollow',
  tabindex: '2',
  class: 'cta'
}

// The editor value's path is typed as a full relation; these fixtures only carry what the converter reads.
const asInternal = (value: unknown): InternalLinkValue => value as InternalLinkValue

const internalLink = (internalType: string | null, overrides: Partial<LinkValue> = {}): LinkValue => {
  const value: Partial<LinkValue> = {
    ...attributes,
    linktype: 'internal',
    internal: 12,
    internalType,
    direct: null,
    fullPath: '/en/about',
    ...overrides
  }
  return value as LinkValue
}

const directLink = (direct: string | null): LinkValue => {
  const value: Partial<LinkValue> = { ...attributes, linktype: 'direct', direct, internal: null, internalType: null }
  return value as LinkValue
}

describe('link value converter', () => {
  describe('convertType', () => {
    it.each([
      ['document', 'document'],
      ['asset', 'asset'],
      ['object', 'data-object']
    ])('maps the stored type %s to the element type %s', (stored, elementType) => {
      expect(convertType(stored)).toBe(elementType)
    })

    it.each([undefined, null])('is null for %p', (type) => {
      expect(convertType(type)).toBeNull()
    })
  })

  describe('to the editor value', () => {
    it('turns an internal link into an element path, keeping the attributes', () => {
      expect(convertToInternalLinkValue(internalLink('document'))).toEqual({
        ...attributes,
        path: { type: 'document', id: 12, fullPath: '/en/about', subtype: 'document' }
      })
    })

    it('maps a data object link to the data-object element type', () => {
      expect(convertToInternalLinkValue(internalLink('object')).path).toEqual(expect.objectContaining({ type: 'data-object', subtype: 'object' }))
    })

    it('uses id 0 for an internal link without a target id', () => {
      expect(convertToInternalLinkValue(internalLink('asset', { internal: null })).path).toEqual(expect.objectContaining({ id: 0 }))
    })

    it('has no path for an internal link without a type', () => {
      expect(convertToInternalLinkValue(internalLink(null)).path).toBeNull()
    })

    it('turns a direct link into a free-text path', () => {
      expect(convertToInternalLinkValue(directLink('https://pimcore.com')).path).toEqual({ textInput: true, fullPath: 'https://pimcore.com' })
    })

    it('uses an empty free-text path for a direct link without a URL', () => {
      expect(convertToInternalLinkValue(directLink(null)).path).toEqual({ textInput: true, fullPath: '' })
    })

    it('drops a null target', () => {
      expect(convertToInternalLinkValue({ ...directLink('x'), target: null } as unknown as LinkValue).target).toBeUndefined()
    })
  })

  describe('back to the stored value', () => {
    it('stores an element path as an internal link', () => {
      expect(convertFromInternalLinkValue(asInternal({ ...attributes, path: { type: 'document', id: 12, fullPath: '/en/about' } }))).toEqual({
        ...attributes,
        linktype: 'internal',
        direct: null,
        internal: 12,
        internalType: 'document',
        fullPath: '/en/about'
      })
    })

    it('stores a data object as type "object"', () => {
      expect(convertFromInternalLinkValue(asInternal({ path: { type: 'data-object', id: 3, fullPath: '/cars/a' } })).internalType).toBe('object')
    })

    it('stores a free-text path as a direct link', () => {
      expect(convertFromInternalLinkValue(asInternal({ path: { textInput: true, fullPath: 'https://pimcore.com' } }))).toEqual(expect.objectContaining({
        linktype: 'direct',
        direct: 'https://pimcore.com',
        internal: null,
        internalType: null,
        fullPath: 'https://pimcore.com'
      }))
    })

    it('fills every missing attribute with an empty value', () => {
      expect(convertFromInternalLinkValue({})).toEqual({
        text: '',
        linktype: 'internal',
        direct: null,
        internal: undefined,
        internalType: null,
        fullPath: undefined,
        target: null,
        parameters: '',
        anchor: '',
        title: '',
        accesskey: '',
        rel: '',
        tabindex: '',
        class: ''
      })
    })
  })

  describe('round trip', () => {
    it.each([
      ['an internal document link', internalLink('document')],
      ['an internal asset link', internalLink('asset')],
      ['an internal data object link', internalLink('object')],
      ['a direct link', directLink('https://pimcore.com')]
    ])('preserves %s', (_label, value) => {
      const roundTripped = convertFromInternalLinkValue(convertToInternalLinkValue(value))

      expect(roundTripped).toEqual(expect.objectContaining({
        ...attributes,
        linktype: value.linktype,
        internal: value.linktype === 'internal' ? value.internal : null,
        internalType: value.internalType,
        direct: value.linktype === 'direct' ? value.direct : null
      }))
    })
  })
})
