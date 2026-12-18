/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type Meta } from '@storybook/react'
import { Accordion, type AccordionItemType } from './accordion'
import { type CollapseProps } from 'antd'
import React from 'react'
import { Button } from '@Pimcore/components/button/button'
import { Grid } from '@Pimcore/components/grid/grid'
import { createColumnHelper } from '@Pimcore/components/grid/grid-table'

const config: Meta = {
  title: 'Components/Layout/[Deprecated] Accordion',
  component: Accordion,
  parameters: {
    layout: 'fullscreen'
  },
  tags: ['autodocs']
}
export default config

const item1: AccordionItemType = {
  key: '1',
  title: <span>This is panel header 1</span>,
  subtitle: <span style={ { color: 'grey' } }>I ate a clock yesterday, and it was so time-consuming, especially when I went back for seconds!</span>,

  extra: <Button
    type="text"
         >Extra</Button>,
  children: <p>Mount Vesuvius is a stratovolcano, which is an extremely deadly form of volcano.</p>
}

const successItem: AccordionItemType = {
  key: '1',
  theme: 'theme-success',
  title: <span>This is panel header 1</span>,
  subtitle: <span style={ { color: 'grey' } }>I ate a clock yesterday, and it was so time-consuming, especially when I went back for seconds!</span>,
  children: <p>Mount Vesuvius is a stratovolcano, which is an extremely deadly form of volcano.</p>
}

const primaryItem: AccordionItemType = {
  key: '1',
  theme: 'theme-primary',
  title: <span>This is panel header 1</span>,
  subtitle: <span style={ { color: 'grey' } }>I ate a clock yesterday, and it was so time-consuming, especially when I went back for seconds!</span>,
  children: <p>Mount Vesuvius is a stratovolcano, which is an extremely deadly form of volcano.</p>
}

const item2: AccordionItemType = {
  key: '2',
  title: <span>This is panel header 2</span>,
  children: <p>The ancient Egyptians were the first to tame the cat (in about 3000 BC), and used them to control
    pests.</p>
}

const item3: AccordionItemType = {
  key: '3',
  title: <span>This is panel header 3</span>,
  children: <p></p>,
  disabled: true
}

const items: CollapseProps['items'] = [
  item1,
  item2
]
export const DefaultSinglePanel = {
  args: {
    items: [item1]
  }
}

export const Primary = {
  args: {
    items: [primaryItem]
  }
}
export const Success = {
  args: {
    items: [successItem]
  }
}

export const ChevronLeft = {
  args: {
    items: [item1],
    expandIconPosition: 'start'
  }
}

export const CollapseDisabled = {
  args: {
    items: [item3]
  }
}

export const Bordered = {
  args: {
    bordered: true,
    size: 'small',
    items: [{
      key: '1',
      title: <>Lorem ipsum</>,
      info: 'ID: 3',
      children: <p>aasdf</p>
    }]
  }
}

interface Language {
  language: string
  abbreviation: string
}

const languageColumnHelper = createColumnHelper<Language>()

const languageColumns = [
  languageColumnHelper.accessor('language', {}),
  languageColumnHelper.accessor('abbreviation', {})
]

const languageData: Language[] = [
  { language: 'English', abbreviation: 'en' },
  { language: 'German', abbreviation: 'de' },
  { language: 'French', abbreviation: 'fr' }
]

export const BorderedWithTable = {
  args: {
    bordered: true,
    table: true,
    activeKey: '1',
    size: 'small',
    items: [{
      key: '1',
      title: <>Table inside accordion</>,
      children: (
        <Grid
          columns={ languageColumns }
          data={ languageData }
        />
      )
    }]
  }
}

export const Ghost = {
  args: {
    items,
    ghost: true
  }
}

export const Spaced = {
  args: {
    items,
    spaced: true
  }
}

export const ActiveKeyControlled = {
  args: {
    items,
    spaced: true,
    activeKey: '2'
  }
}

export const ExclusiveAccordion = {
  args: {
    items,
    spaced: true,
    accordion: true
  }
}
