/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { buildMetadataPatches } from '../build-metadata-patches'
import { type BatchEdit } from '../../batch-edit-provider'

/**
 * Regression test for platform-version#914: the asset patch endpoint reads the append mode from "action",
 * next to "data", and treats null data as "clear the field" whatever the action is.
 */
describe('buildMetadataPatches', () => {
  const relation = { id: 81, type: 'object', subtype: 'object', fullPath: '/Cars/Cobra', isPublished: true }
  const relationEdit = { rowId: 'row-1', key: 'CarImages.cars', type: 'metadata.manyToManyRelation', locale: null } as unknown as BatchEdit
  const titleEdit = { rowId: 'row-2', key: 'CarImages.title', type: 'metadata.input', locale: 'en' } as unknown as BatchEdit

  it.each(['add', 'remove', 'replace'])('sends the action "%s" next to the selected relations', (action) => {
    const values = { 'row-1': { 'CarImages.cars': { action, data: [relation] } } }

    expect(buildMetadataPatches([relationEdit], values)).toEqual([
      { name: 'CarImages.cars', language: null, type: 'metadata.manyToManyRelation', action, data: [relation] }
    ])
  })

  it.each(['add', 'remove'])('does not clear the existing relations when "%s" is applied without a selection', (action) => {
    const values = { 'row-1': { 'CarImages.cars': { action, data: null } } }

    expect(buildMetadataPatches([relationEdit], values)[0]).toMatchObject({ action, data: [] })
  })

  it('clears the field when it is replaced with an empty selection', () => {
    const values = { 'row-1': { 'CarImages.cars': { action: 'replace', data: null } } }

    expect(buildMetadataPatches([relationEdit], values)[0]).toMatchObject({ action: 'replace', data: null })
  })

  it('keeps plain values untouched', () => {
    const values = { 'row-2': { 'CarImages.title': 'Cobra' } }

    expect(buildMetadataPatches([titleEdit], values)).toEqual([
      { name: 'CarImages.title', language: 'en', type: 'metadata.input', data: 'Cobra' }
    ])
  })

  it('keeps a single relation untouched', () => {
    const values = { 'row-2': { 'CarImages.title': relation } }

    expect(buildMetadataPatches([titleEdit], values)[0]).toEqual(
      { name: 'CarImages.title', language: 'en', type: 'metadata.input', data: relation }
    )
  })
})
