/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock(
  '@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/components/editables-renderer/render-editable',
  () => ({ EDITABLE_DEFAULT_FIELD_WIDTHS: {} })
)

// eslint-disable-next-line import/first
import { processBlockTemplate } from './template-processor'
// eslint-disable-next-line import/first
import { type BlockManager } from './block-manager'

// getRealEditableName() of the real manager returns the data-real-name of the container, e.g. "inner" for "outer:3.inner"
const blockManagerFor = (editableName: string, realName?: string): BlockManager => ({
  getEditableName: () => editableName,
  getRealEditableName: () => realName ?? editableName.split(':').pop() ?? editableName
}) as unknown as BlockManager

const templateEditable = (name: string, type = 'input'): any => ({
  id: `pimcore_editable_${name.replace(/[:.]/g, '_')}`,
  name,
  type,
  config: {}
})

describe('processBlockTemplate', () => {
  let warnSpy: jest.SpyInstance

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
  })

  it('replaces the placeholder key in editable names without warning', () => {
    const { editableDefinitions } = processBlockTemplate(
      {
        templateHtml: '<div data-name="items:1000000.term"></div>',
        blockManager: blockManagerFor('items'),
        nextKey: 5
      },
      [templateEditable('items:1000000.term')]
    )

    expect(editableDefinitions.map(definition => definition.name)).toEqual(['items:5.term'])
    expect(warnSpy).not.toHaveBeenCalled()
  })

  describe('names built from the block index', () => {
    it('replaces the placeholder key in editable names, ids and the name attributes of the html', () => {
      const html = [
        '<div class="pimcore_block_entry" data-key="1000000">',
        '<div id="pimcore_editable_items_1000000_details1000000" data-name="items:1000000.details1000000" data-real-name="details1000000" data-block-names="items, details1000000" data-block-indexes="1000000"></div>',
        '<div id="pimcore_editable_items_1000000_term" data-name="items:1000000.term"></div>',
        '</div>'
      ].join('')

      const { html: processedHtml, editableDefinitions } = processBlockTemplate(
        { templateHtml: html, blockManager: blockManagerFor('items'), nextKey: 5 },
        [templateEditable('items:1000000.term'), templateEditable('items:1000000.details1000000', 'areablock')]
      )

      expect(editableDefinitions.map(definition => definition.name)).toEqual(['items:5.term', 'items:5.details5'])
      expect(editableDefinitions.map(definition => definition.id)).toEqual([
        'pimcore_editable_items_5_term',
        'pimcore_editable_items_5_details5'
      ])
      expect(editableDefinitions[1].realName).toMatch(/details5$/)
      expect(processedHtml).toContain('id="pimcore_editable_items_5_details5"')
      expect(processedHtml).toContain('data-name="items:5.details5"')
      expect(processedHtml).toContain('data-real-name="details5"')
      expect(processedHtml).toContain('data-block-names="items, details5"')
      expect(processedHtml).toContain('data-block-indexes="5"')
      expect(processedHtml).toContain('data-key="5"')
      expect(processedHtml).not.toContain('1000000')
      expect(warnSpy).not.toHaveBeenCalled()
    })

    it('replaces the placeholder key at any position inside a name', () => {
      const { editableDefinitions } = processBlockTemplate(
        { templateHtml: '', blockManager: blockManagerFor('items'), nextKey: 12 },
        [templateEditable('items:1000000.1000000details'), templateEditable('items:1000000.d_1000000_x')]
      )

      expect(editableDefinitions.map(definition => definition.name)).toEqual([
        'items:12.12details',
        'items:12.d_12_x'
      ])
    })

    it('leaves longer numbers that merely contain the placeholder key alone', () => {
      const { editableDefinitions } = processBlockTemplate(
        { templateHtml: '', blockManager: blockManagerFor('items'), nextKey: 5 },
        [templateEditable('items:1000000.price10000000'), templateEditable('items:1000000.price21000000')]
      )

      expect(editableDefinitions.map(definition => definition.name)).toEqual([
        'items:5.price10000000',
        'items:5.price21000000'
      ])
    })

    it('does not touch the placeholder key in the visible content of the html', () => {
      const html = '<div data-name="items:1000000.term"><p>Budget: 1000000 EUR</p><input value="1000000"></div>'

      const { html: processedHtml } = processBlockTemplate(
        { templateHtml: html, blockManager: blockManagerFor('items'), nextKey: 5 },
        [templateEditable('items:1000000.term')]
      )

      expect(processedHtml).toContain('<p>Budget: 1000000 EUR</p>')
      expect(processedHtml).toContain('data-name="items:5.term"')
    })

    it('resolves the enclosing block and the own key of a nested block', () => {
      const html = '<div data-name="outer:1000000.inner:1000000.details1000000" id="pimcore_editable_outer_1000000_inner_1000000_details1000000"></div>'

      const { html: processedHtml, editableDefinitions } = processBlockTemplate(
        { templateHtml: html, blockManager: blockManagerFor('outer:3.inner', 'inner'), nextKey: 7 },
        [templateEditable('outer:1000000.inner:1000000.details1000000')]
      )

      expect(editableDefinitions.map(definition => definition.name)).toEqual(['outer:3.inner:7.details7'])
      expect(processedHtml).toContain('data-name="outer:3.inner:7.details7"')
      expect(processedHtml).not.toContain('1000000')
    })
  })

  it('warns when an editable name built from the block index still contains the placeholder', () => {
    const { editableDefinitions } = processBlockTemplate(
      {
        templateHtml: '<div data-name="items:1000000.details1000001"></div>',
        blockManager: blockManagerFor('items'),
        nextKey: 5
      },
      [templateEditable('items:1000000.term'), templateEditable('items:1000000.details1000001', 'areablock')]
    )

    expect(warnSpy).toHaveBeenCalledTimes(1)
    const message = warnSpy.mock.calls[0][0] as string
    expect(message).toContain('items')
    expect(message).toContain('items:5.details1000001')
    expect(message).toContain('reload(true)')
    expect(editableDefinitions.map(definition => definition.name)).toEqual([
      'items:5.term',
      'items:5.details1000001'
    ])
  })
})
