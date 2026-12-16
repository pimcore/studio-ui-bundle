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
import { render, screen, within } from '@testing-library/react'
import { type CategoriesList, type IObjectVersionsFieldsList } from '@Pimcore/modules/element/editor/shared-tab-manager/tabs/versions/components/versions-fields-list/types'
import { ObjectVersionsFieldsView } from './object-versions-fields-view'

// The per-type value renderers have their own suites; the stand-ins show what each column receives.
jest.mock('../data-component/data-component', () => ({
  DataComponent: ({ value, fieldType, className, isExpandedUnmodifiedFields }: { value: unknown, fieldType: string, className: string, isExpandedUnmodifiedFields: boolean }) => (
    <div
      className={ className }
      data-expanded={ String(isExpandedUnmodifiedFields) }
      data-testid="value"
    >{fieldType}: {JSON.stringify(value)}</div>
  )
}))
jest.mock('../property-element-link/property-element-link', () => ({
  PropertyElementLink: ({ value, propertyType, className }: { value: unknown, propertyType: string, className: string }) => (
    <div
      className={ className }
      data-testid="value"
    >link {propertyType}: {JSON.stringify(value)}</div>
  )
}))
jest.mock('@Pimcore/modules/app/utils/auto-hide-empty-content/auto-hide-empty-content', () => ({
  AutoHideEmptyContent: ({ children }: { children: React.ReactNode }) => <section>{children}</section>
}))
jest.mock('@Pimcore/components/tooltip-icon/tooltip-icon', () => ({
  TooltipIcon: ({ tooltip }: { tooltip: string }) => <span>tooltip: {tooltip}</span>
}))

const field = (name: string, overrides: Record<string, unknown> = {}, values: Record<string, unknown> = {}): IObjectVersionsFieldsList['data'][number] => {
  const item: Record<string, unknown> = {
    Field: { name, title: name, fieldtype: 'input', fieldBreadcrumbTitle: 'Car', ...overrides },
    v1: `${name} 1`,
    v2: `${name} 2`,
    ...values
  }
  return item as unknown as IObjectVersionsFieldsList['data'][number]
}

const renderView = (breadcrumbs: Array<{ key: string, fieldKeys: string[] }>, data: Array<IObjectVersionsFieldsList['data'][number]>, versionKeys = ['v1', 'v2']): void => {
  render(
    <ObjectVersionsFieldsView
      breadcrumbsList={ breadcrumbs as CategoriesList }
      isExpandedUnmodifiedFields={ false }
      versionKeysList={ versionKeys }
      versionViewData={ data }
    />
  )
}

describe('ObjectVersionsFieldsView', () => {
  describe('section titles', () => {
    it('translates the system data and properties sections', () => {
      renderView([{ key: 'systemData', fieldKeys: [] }, { key: 'properties', fieldKeys: [] }], [])

      expect(screen.getByText('version.category.title.systemData')).toBeInTheDocument()
      expect(screen.getByText('version.category.title.properties')).toBeInTheDocument()
    })

    it('splits a nested section path into a title and a sub title', () => {
      renderView([{ key: 'Car/Engine/Specs', fieldKeys: [] }], [])

      expect(screen.getByText('Car')).toBeInTheDocument()
      expect(screen.getByText('| Engine | Specs')).toBeInTheDocument()
    })

    it('renders no title for an empty section key', () => {
      const { container } = render(
        <ObjectVersionsFieldsView
          breadcrumbsList={ [{ key: '', fieldKeys: [] }] as unknown as CategoriesList }
          isExpandedUnmodifiedFields={ false }
          versionKeysList={ [] }
          versionViewData={ [] }
        />
      )

      expect(container.querySelector('strong')).toBeNull()
    })
  })

  describe('fields', () => {
    it('shows each field of a section once per version, in version order', () => {
      renderView([{ key: 'Car', fieldKeys: ['name'] }], [field('name')])

      expect(screen.getAllByTestId('value').map((value) => value.textContent)).toEqual(['input: "name 1"', 'input: "name 2"'])
    })

    it('shows only fields listed in the section and belonging to it', () => {
      renderView([{ key: 'Car', fieldKeys: ['name', 'color'] }], [
        field('name'),
        field('color', { fieldBreadcrumbTitle: 'Other' }),
        field('price')
      ])

      expect(screen.getAllByTestId('value').map((value) => value.textContent)).toEqual(['input: "name 1"', 'input: "name 2"'])
    })

    it('titles a system data field with its translated version key', () => {
      renderView([{ key: 'systemData', fieldKeys: ['modificationDate'] }], [
        field('modificationDate', { title: 'modificationDate', fieldBreadcrumbTitle: 'systemData' })
      ])

      expect(screen.getByText('version.modificationDate')).toBeInTheDocument()
    })

    it('names the locale of a localized field', () => {
      renderView([{ key: 'Car', fieldKeys: ['name'] }], [field('name', { locale: 'de' })])

      expect(screen.getByText('| DE')).toBeInTheDocument()
    })

    it('explains which attributes of a field changed', () => {
      renderView([{ key: 'Car', fieldKeys: ['image'] }], [field('image', {}, { modifiedAttributes: ['crop', 'hotspots'] })])

      expect(screen.getByText('tooltip: version.changed-attributes')).toBeInTheDocument()
    })

    it('highlights only the compared version of a modified field', () => {
      renderView([{ key: 'Car', fieldKeys: ['name'] }], [field('name', {}, { isModifiedValue: true })])

      const [main, compared] = screen.getAllByTestId('value')
      expect(main).not.toHaveClass('versionFieldItemHighlight')
      expect(compared).toHaveClass('versionFieldItemHighlight')
    })

    it.each(['asset', 'document', 'object'])('links a %s property instead of rendering its value', (propertyType) => {
      renderView([{ key: 'properties', fieldKeys: ['related'] }], [field('related', { fieldtype: propertyType, fieldBreadcrumbTitle: 'properties' })])

      expect(screen.getAllByTestId('value').map((value) => value.textContent)).toEqual([
        `link ${propertyType}: "related 1"`,
        `link ${propertyType}: "related 2"`
      ])
    })
  })

  describe('a modified block or field collection that is empty in a version', () => {
    it.each(['block', 'fieldcollections'])('shows an "empty" placeholder for the empty %s', (fieldtype) => {
      renderView([{ key: 'Car', fieldKeys: ['items'] }], [field('items', { fieldtype }, { isModifiedValue: true, v1: null, v2: [{ a: 1 }] })])

      expect(screen.getAllByText('empty')).toHaveLength(1)
    })

    it('shows no placeholder for an unmodified field', () => {
      renderView([{ key: 'Car', fieldKeys: ['items'] }], [field('items', { fieldtype: 'block' }, { v1: null })])

      expect(screen.queryByText('empty')).not.toBeInTheDocument()
    })

    it('shows no placeholder for a simple type', () => {
      renderView([{ key: 'Car', fieldKeys: ['name'] }], [field('name', {}, { isModifiedValue: true, v1: null })])

      expect(screen.queryByText('empty')).not.toBeInTheDocument()
    })
  })

  it('renders nothing without sections', () => {
    const { container } = render(
      <ObjectVersionsFieldsView
        isExpandedUnmodifiedFields
        versionKeysList={ ['v1'] }
        versionViewData={ [field('name')] }
      />
    )

    expect(container).toBeEmptyDOMElement()
    expect(within(container).queryByTestId('value')).toBeNull()
  })
})
