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
import fs from 'fs'
import path from 'path'
import { type TFunction } from 'i18next'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { render, screen } from '@testing-library/react'
import { buildAdvancedBody, renderColumnTitle, renderRightToolbar } from './grid-config-list-items'
import { truncatePath } from '@Pimcore/components/preview-mode/preview-mode-bar'

jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => ({
  createStyles: () => () => ({ styles: {}, cx: (...classNames: unknown[]) => classNames.filter(Boolean).join(' '), theme: {} }),
  css: () => '',
  cx: () => '',
  keyframes: () => ''
}))
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({
  IconButton: ({ tooltip, onClick }: any) => <button onClick={ onClick }>{tooltip.title}</button>
}))
jest.mock('@Pimcore/components/space/space', () => ({ Space: ({ children }: any) => <div data-testid='toolbar'>{children}</div> }))
jest.mock('@Pimcore/components/tooltip/tooltip', () => ({ Tooltip: ({ children, title }: any) => <span data-title={ title }>{children}</span> }))
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/view-layer/components/search-mode-column-badge/search-mode-column-badge', () => ({
  SearchModeColumnBadge: () => <i>badge</i>
}))
jest.mock('./forms/advanced-column-form/advanced-column-form', () => ({ AdvancedColumnForm: () => <i>form</i> }))
jest.mock('./forms/advanced-column-form/preview/preview', () => ({ Preview: () => <i>preview</i> }))
jest.mock('@Pimcore/components/preview-mode/column-preview', () => ({ ColumnPreview: ({ children }: any) => <>{children()}</> }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/modules/element/components/language-selection/permission-based-language-selection-control', () => ({
  PermissionBasedLanguageSelectionControl: () => null
}))
jest.mock('@Pimcore/components/language-selection/provider/use-language-selection', () => ({ useLanguageSelection: jest.fn() }))
jest.mock('@Pimcore/modules/element/element-selector/provider/element-selector/element-selector-provider', () => ({ SelectionType: {} }))
jest.mock('@Pimcore/modules/element/element-selector/provider/element-selector/use-element-selector', () => ({ useElementSelector: jest.fn() }))

const t = ((key: string) => `t:${key}`) as unknown as TFunction
const simple = { key: 'title', group: ['a', 'b'], config: { fieldDefinition: { title: 'Field title' } } } as unknown as AvailableColumn
const plain = { key: 'id', config: {} } as unknown as AvailableColumn
const advanced = { key: 'advanced', __meta: { advancedColumnConfig: { title: 'Mine' } } } as unknown as AvailableColumn

const GROUP_TITLE = 'Dimensions'
const KEY_COLUMN_KEY = 'technicalAttributes'

const keyColumn = (config: Record<string, unknown>): AvailableColumn => ({
  key: KEY_COLUMN_KEY,
  type: 'dataobject.classificationstore',
  group: ['Structured Data'],
  config: { groupId: 7, keyId: 2, variant: null, fieldDefinition: { name: 'height', title: 'height' }, ...config }
}) as unknown as AvailableColumn

const titleOf = (column: AvailableColumn): string => {
  const { container, unmount } = render(<>{renderColumnTitle(column, t)}</>)
  const text = container.textContent ?? ''
  unmount()

  return text
}

describe('AC1: the list helpers render the same items as before', () => {
  it('AC1: a simple column shows its translated field title with the group as tooltip', () => {
    render(<>{renderColumnTitle(simple, t)}</>)
    expect(screen.getByText('t:Field title').closest('span[data-title]')?.getAttribute('data-title')).toBe('a/b')
  })

  it('AC1: a simple column without field definition falls back to its key', () => {
    render(<>{renderColumnTitle(plain, t)}</>)
    expect(screen.getByText('t:id')).toBeTruthy()
  })

  it('AC1: an advanced column shows its title, or the placeholder', () => {
    const { unmount } = render(<>{renderColumnTitle(advanced, t)}</>)
    expect(screen.getByText('Mine')).toBeTruthy()
    unmount()
    render(<>{renderColumnTitle({ key: 'advanced' } as unknown as AvailableColumn, t)}</>)
    expect(screen.getByText('Add a title')).toBeTruthy()
  })

  it('AC1: an open advanced item has the form body, a collapsed one adds the preview only while preview is on', () => {
    const options = { column: advanced, uniqueId: 'u1', onChange: jest.fn() }
    expect(buildAdvancedBody({ ...options, previewEnabled: false })).not.toHaveProperty('collapsedBody')
    const withPreview = buildAdvancedBody({ ...options, previewEnabled: true })
    expect(withPreview).toHaveProperty('body')
    render(<>{withPreview.body}{withPreview.collapsedBody}</>)
    expect(screen.getByText('form')).toBeTruthy()
    expect(screen.getByText('preview')).toBeTruthy()
  })

  it('AC1: the toolbar has convert (when convertible), language and remove; search-mode columns only the badge', () => {
    const onConvert = jest.fn()
    const onRemove = jest.fn()
    const { unmount } = render(<>{renderRightToolbar({ column: plain, uniqueId: 'u', t, isConvertible: true, languageSelection: <b>lang</b>, onConvert, onRemove })}</>)
    screen.getByText('t:listing.grid-config.convert-to-advanced').click()
    screen.getByText('t:remove').click()
    expect(onConvert).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.getByText('lang')).toBeTruthy()
    unmount()

    render(<>{renderRightToolbar({ column: plain, uniqueId: 'u', t, isConvertible: false, languageSelection: null, onConvert, onRemove })}</>)
    expect(screen.queryByText('t:listing.grid-config.convert-to-advanced')).toBeNull()
  })
})

// AC4: the row gains the group prefix and keeps the key half it shows today
describe('the group half of a grid-config row', () => {
  it('shows the group title in front of the key half, with the variant suffix last', () => {
    const title = titleOf(keyColumn({
      groupTitle: GROUP_TITLE,
      groupTitleTranslated: true,
      variant: 'metric',
      fieldDefinition: { name: 'height', title: 'height', fieldtype: 'multiValue', variants: [{ name: 'metric', label: 'Metric' }] }
    }))

    expect(title).toBe(`${GROUP_TITLE} - t:height (Metric)`)
  })

  it('translates a group title that no label row supplied', () => {
    expect(titleOf(keyColumn({ groupTitle: 'dimensions', groupTitleTranslated: false }))).toBe('t:dimensions - t:height')
  })

  // the row's key half is unchanged: the field definition title, else the key, through t()
  it('keeps falling back to the column key for the key half', () => {
    expect(titleOf(keyColumn({ groupTitle: GROUP_TITLE, groupTitleTranslated: true, fieldDefinition: { name: 'height' } })))
      .toBe(`${GROUP_TITLE} - t:${KEY_COLUMN_KEY}`)
  })

  // AC10: a group that resolved no title leaves the row exactly as it reads today
  it('leaves the row untouched where the group resolved no title', () => {
    expect(titleOf(keyColumn({ groupTitle: null, groupTitleTranslated: false }))).toBe('t:height')
    expect(titleOf(keyColumn({}))).toBe('t:height')
  })

  // AC8: an advanced column is labelled by the title it carries, which no prefix is added to
  it('leaves an advanced column showing the title it carries', () => {
    expect(titleOf(advanced)).toBe('Mine')
  })
})

describe('AC2: the preview bar shortens paths as before', () => {
  it('AC2: one, two and five parts', () => {
    expect(truncatePath('/a')).toBe('a')
    expect(truncatePath('/a/b')).toBe('a/ b')
    expect(truncatePath('/a/b/c/d/e')).toBe('.../ d/ e')
  })
})

describe('AC3: the list file keeps what F12 reads as text', () => {
  it('AC3: grid-config-list.tsx keeps the dependency list and both preview literals', () => {
    const list = fs.readFileSync(path.join(__dirname, 'grid-config-list.tsx'), 'utf8')
    expect(list).toContain('<SimpleColumnPreview column={ column } />')
    expect(list).toContain('<SimpleColumnPreviewsProvider')
    expect(list).toContain('[columns, advancedColumnTemplate, sourceFieldTypes, previewEnabled, onExpandPipelineItem, focusedPipelineItem]')
  })
})
