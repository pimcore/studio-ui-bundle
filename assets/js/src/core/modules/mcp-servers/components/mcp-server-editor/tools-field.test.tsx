/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// antd-style is untranspiled ESM and the real styles inject CSS jsdom cannot parse.
jest.mock('@Pimcore/components/select/select.styles', () => ({
  useStyles: () => ({ styles: new Proxy({}, { get: (_target, name) => String(name) }) })
}))

jest.mock('@Pimcore/components/flex/flex', () => ({ Flex: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))
jest.mock('@Pimcore/components/text/text', () => ({ Text: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }))
jest.mock('@Pimcore/components/tag/tag', () => ({ Tag: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@Pimcore/components/spin/spin', () => ({ Spin: () => null }))
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/providers/field-width/use-field-width', () => ({
  useFieldWidthOptional: () => undefined
}))

/* eslint-disable import/first */
import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { type McpTool } from '../../mcp-servers-api-slice.gen'
import { ToolsField } from './tools-field'

const tools = [
  { name: 'get_data_object', title: 'Get Data Object', description: 'Reads one object', requiredScope: 'mcp:read' },
  { name: 'ping', title: 'Health Check', description: 'Answers pong', requiredScope: 'mcp:read' }
] as McpTool[]

// antd's CSS-in-JS rules use selectors jsdom's computed-style engine rejects; the dropdown only needs plain values.
beforeAll(() => {
  jest.spyOn(window, 'getComputedStyle').mockImplementation(() => ({ overflow: 'visible', getPropertyValue: () => '' }) as unknown as CSSStyleDeclaration)
})

afterAll(() => {
  jest.restoreAllMocks()
})

const shownTitles = (): string[] => Array.from(document.querySelectorAll('.ant-select-item-option-content'))
  .map((option) => option.querySelector('span')?.textContent ?? '')

const search = (text: string): void => {
  render(
    <ToolsField
      onChange={ () => {} }
      tools={ tools }
      value={ [] }
    />
  )
  const combobox = screen.getByRole('combobox')
  fireEvent.mouseDown(combobox)
  fireEvent.change(combobox, { target: { value: text } })
}

describe('ToolsField search', () => {
  it.each([
    ['the shown title', 'Get Data Object', ['Get Data Object']],
    ['a part of the title in another case', 'health ch', ['Health Check']],
    ['the tool name', 'get_data_object', ['Get Data Object']],
    ['a name that the title does not contain', 'ping', ['Health Check']],
    ['a text no tool has', 'zzz', []],
    ['an empty text', '', ['Get Data Object', 'Health Check']]
  ])('finds tools by %s', (_case, text, expected) => {
    search(text)

    expect(shownTitles()).toEqual(expected)
  })
})
