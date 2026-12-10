/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import type { Meta, StoryObj } from '@storybook/react'
import React from 'react'
import { Flex, InputNumber } from 'antd'
import { Form } from '../form'
import { FormKit } from '../form-kit'
import { Input } from '../../input/input'
import { TextArea } from '../../textarea/textarea'
import { Select } from '../../select/select'
import { Switch } from '../../switch/switch'
import { Text } from '../../text/text'
import { Checkbox } from '../../checkbox/checkbox'
import { FormAnnotationsProvider, type FormAnnotations } from './form-annotations-provider'

const config: Meta<typeof FormAnnotationsProvider> = {
  title: 'Components/Data Entry/Form/Annotations/Agent Proposals',
  component: FormAnnotationsProvider,
  parameters: {
    docs: {
      description: {
        component: `Demonstrates how the annotation system powers **agent proposals** for class definitions
and data hub configurations. The agent computes a diff between the current and proposed state, then passes
it as an annotation map — the same form renders as a review with no code changes.

**Use cases:**
- An AI agent proposes structural changes to a class definition (add fields, rename, reorder)
- An AI agent suggests a data hub configuration based on requirements
- A human reviews the proposal: green = added, gold = changed, blue = moved, red = removed`
      }
    }
  }
}

export default config

type Story = StoryObj<typeof FormAnnotationsProvider>

// ---------------------------------------------------------------------------
// All Field Types
// ---------------------------------------------------------------------------

const AllFieldTypeFields = (): React.JSX.Element => (
  <Form
    initialValues={ {
      inputField: 'Text value',
      textareaField: 'Multi-line text value',
      selectField: 'a',
      numberField: 42,
      switchOn: true,
      switchOff: false,
      checkboxChecked: true,
      checkboxUnchecked: false
    } }
    layout="vertical"
  >
    <FormKit.Panel title="All Field Types">
      <Form.Item
        label="Input"
        name="inputField"
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Textarea"
        name="textareaField"
      >
        <TextArea rows={ 2 } />
      </Form.Item>

      <Form.Item
        label="Select"
        name="selectField"
      >
        <Select options={ [{ label: 'Option A', value: 'a' }, { label: 'Option B', value: 'b' }] } />
      </Form.Item>

      <Form.Item
        label="Number"
        name="numberField"
      >
        <InputNumber />
      </Form.Item>

      <Form.Item name="switchOn">
        <Switch labelRight="Switch (on)" />
      </Form.Item>

      <Form.Item name="switchOff">
        <Switch labelRight="Switch (off)" />
      </Form.Item>

      <Form.Item name="checkboxChecked">
        <Checkbox>Checkbox (checked)</Checkbox>
      </Form.Item>

      <Form.Item name="checkboxUnchecked">
        <Checkbox>Checkbox (unchecked)</Checkbox>
      </Form.Item>
    </FormKit.Panel>
  </Form>
)

/** All field types without annotations */
export const AllFieldTypesBefore: Story = {
  name: 'All Field Types — Before',
  render: () => (
    <FormAnnotationsProvider annotations={ {} }>
      <AllFieldTypeFields />
    </FormAnnotationsProvider>
  )
}

/** All field types with every annotation status */
export const AllFieldTypesAfter: Story = {
  name: 'All Field Types — After',
  render: () => (
    <FormAnnotationsProvider annotations={ {
      inputField: { status: 'changed', hint: 'was: "Text value"' },
      textareaField: { status: 'added' },
      selectField: { status: 'changed', hint: 'was: "Option A"' },
      numberField: { status: 'changed', hint: 'was: 42' },
      switchOn: { status: 'changed', hint: 'was: off' },
      switchOff: { status: 'removed' },
      checkboxChecked: { status: 'added' },
      checkboxUnchecked: { status: 'moved', hint: 'Relocated from "Advanced" panel' }
    } }
    >
      <AllFieldTypeFields />
    </FormAnnotationsProvider>
  )
}

// ---------------------------------------------------------------------------
// Class Definition Proposal
// ---------------------------------------------------------------------------

const ClassDefinitionFields = (): React.JSX.Element => (
  <Form
    initialValues={ {
      name: 'Product',
      description: 'Product catalogue item with SEO fields and media relations',
      group: 'Commerce',
      parentClass: '',
      icon: '/bundles/pimcoreadmin/img/flat-color-icons/package.svg',
      allowInherit: true,
      allowVariants: true,
      showVariants: true,
      showFieldLookup: false,
      enableGridLocking: true,
      encryption: false
    } }
    layout="vertical"
  >
    <FormKit.Panel title="Product (Class Definition)">
      <Form.Item
        label="Name"
        name="name"
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Description"
        name="description"
      >
        <TextArea rows={ 2 } />
      </Form.Item>

      <Form.Item
        label="Group"
        name="group"
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Parent class"
        name="parentClass"
      >
        <Input />
      </Form.Item>

      <Form.Item name="allowInherit">
        <Switch labelRight="Allow inherit" />
      </Form.Item>

      <Form.Item name="allowVariants">
        <Switch labelRight="Allow variants" />
      </Form.Item>

      <Form.Item name="showVariants">
        <Switch labelRight="Show variants" />
      </Form.Item>

      <Form.Item name="showFieldLookup">
        <Switch labelRight="Show field lookup" />
      </Form.Item>

      <Form.Item name="enableGridLocking">
        <Switch labelRight="Enable grid locking" />
      </Form.Item>

      <Form.Item name="encryption">
        <Switch labelRight="Encryption" />
      </Form.Item>
    </FormKit.Panel>

    <FormKit.Panel title="Field: SKU (Input)">
      <Form.Item
        label="Name"
        name={ ['sku', 'name'] }
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Title"
        name={ ['sku', 'title'] }
      >
        <Input />
      </Form.Item>

      <Form.Item name={ ['sku', 'mandatory'] }>
        <Switch labelRight="Mandatory" />
      </Form.Item>

      <Form.Item name={ ['sku', 'index'] }>
        <Switch labelRight="Index" />
      </Form.Item>

      <Form.Item name={ ['sku', 'unique'] }>
        <Switch labelRight="Unique" />
      </Form.Item>
    </FormKit.Panel>

    <FormKit.Panel title="Field: SEO Title (Input)">
      <Form.Item
        label="Name"
        name={ ['seoTitle', 'name'] }
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Title"
        name={ ['seoTitle', 'title'] }
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Tooltip"
        name={ ['seoTitle', 'tooltip'] }
      >
        <TextArea rows={ 1 } />
      </Form.Item>

      <Form.Item name={ ['seoTitle', 'mandatory'] }>
        <Switch labelRight="Mandatory" />
      </Form.Item>
    </FormKit.Panel>

    <FormKit.Panel title="Field: Meta Description (Textarea)">
      <Form.Item
        label="Name"
        name={ ['metaDescription', 'name'] }
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Title"
        name={ ['metaDescription', 'title'] }
      >
        <Input />
      </Form.Item>

      <Form.Item name={ ['metaDescription', 'mandatory'] }>
        <Switch labelRight="Mandatory" />
      </Form.Item>
    </FormKit.Panel>
  </Form>
)

/** The form as it normally renders — no annotations, no review markers */
export const ClassDefinitionBefore: Story = {
  name: 'Class Definition — Before (no annotations)',
  render: () => (
    <FormAnnotationsProvider annotations={ {} }>
      <ClassDefinitionFields />
    </FormAnnotationsProvider>
  )
}

const classDefinitionProposal: FormAnnotations = {
  // Class-level changes
  description: { status: 'changed', hint: 'was: "Main product class"' },
  group: { status: 'changed', hint: 'was: (empty)' },
  showFieldLookup: { status: 'changed', hint: 'was: off' },

  // SKU field — existing field, agent proposes making it unique + indexed
  'sku.unique': { status: 'changed', hint: 'was: off — agent recommends uniqueness for SKU' },
  'sku.index': { status: 'changed', hint: 'was: off — needed for search and filtering' },

  // SEO Title — entirely new field proposed by agent
  'seoTitle.name': { status: 'added' },
  'seoTitle.title': { status: 'added' },
  'seoTitle.tooltip': { status: 'added' },
  'seoTitle.mandatory': { status: 'added' },

  // Meta Description — entirely new field proposed by agent
  'metaDescription.name': { status: 'added' },
  'metaDescription.title': { status: 'added' },
  'metaDescription.mandatory': { status: 'added' }
}

/** The same form with the agent's proposal overlaid — every change is tagged and explained */
export const ClassDefinitionAfter: Story = {
  name: 'Class Definition — After (agent proposal)',
  render: () => (
    <FormAnnotationsProvider annotations={ classDefinitionProposal }>
      <ClassDefinitionFields />
    </FormAnnotationsProvider>
  )
}

// ---------------------------------------------------------------------------
// Data Hub Configuration Proposal
// ---------------------------------------------------------------------------

const DataHubFields = (): React.JSX.Element => (
  <Form
    initialValues={ {
      name: 'ProductAPI',
      description: 'GraphQL endpoint for product catalogue',
      type: 'graphql',
      sqlObjectCondition: '',
      schema_queryEntities: 'Product, Category, Manufacturer',
      schema_mutationEntities: 'Product',
      security_method: 'apikey',
      security_skipPermissionCheck: false,
      security_allowedOrigins: '*'
    } }
    layout="vertical"
  >
    <FormKit.Panel title="ProductAPI (Data Hub Configuration)">
      <Form.Item
        label="Name"
        name="name"
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Description"
        name="description"
      >
        <TextArea rows={ 2 } />
      </Form.Item>

      <Form.Item
        label="Type"
        name="type"
      >
        <Select options={ [
          { label: 'GraphQL', value: 'graphql' },
          { label: 'REST', value: 'rest' },
          { label: 'File Export', value: 'file-export' }
        ] }
        />
      </Form.Item>

      <Form.Item
        label="SQL Object Condition"
        name="sqlObjectCondition"
      >
        <Input placeholder="e.g. o_published = 1" />
      </Form.Item>
    </FormKit.Panel>

    <FormKit.Panel title="Schema">
      <Form.Item
        label="Query Entities"
        name="schema_queryEntities"
      >
        <Input />
      </Form.Item>

      <Form.Item
        label="Mutation Entities"
        name="schema_mutationEntities"
      >
        <Input />
      </Form.Item>
    </FormKit.Panel>

    <FormKit.Panel title="Security">
      <Form.Item
        label="Authentication Method"
        name="security_method"
      >
        <Select options={ [
          { label: 'API Key', value: 'apikey' },
          { label: 'OAuth2', value: 'oauth2' },
          { label: 'JWT', value: 'jwt' }
        ] }
        />
      </Form.Item>

      <Form.Item name="security_skipPermissionCheck">
        <Switch labelRight="Skip Permission Check" />
      </Form.Item>

      <Form.Item
        label="Allowed Origins (CORS)"
        name="security_allowedOrigins"
      >
        <Input />
      </Form.Item>
    </FormKit.Panel>
  </Form>
)

/** The data hub config form without annotations */
export const DataHubBefore: Story = {
  name: 'Data Hub Config — Before (no annotations)',
  render: () => (
    <FormAnnotationsProvider annotations={ {} }>
      <DataHubFields />
    </FormAnnotationsProvider>
  )
}

const dataHubProposal: FormAnnotations = {
  // Agent proposes description and SQL condition
  description: { status: 'changed', hint: 'was: (empty) — agent added based on requirements' },
  sqlObjectCondition: { status: 'added', hint: 'Filter to published products only' },

  // Schema changes — agent adds Category + Manufacturer to queries
  schema_queryEntities: { status: 'changed', hint: 'was: "Product" — added Category, Manufacturer for catalogue completeness' },
  schema_mutationEntities: { status: 'changed', hint: 'was: (empty) — agent recommends Product mutations for PIM workflow' },

  // Security — agent upgrades from API Key to OAuth2
  security_method: { status: 'changed', hint: 'was: "API Key" — OAuth2 recommended for production' },
  security_skipPermissionCheck: { status: 'removed', hint: 'Agent disables: unsafe in production' },
  security_allowedOrigins: { status: 'changed', hint: 'was: "*" — restricted to specific domains' }
}

/** The same form with the agent's data hub proposal overlaid */
export const DataHubAfter: Story = {
  name: 'Data Hub Config — After (agent proposal)',
  render: () => (
    <FormAnnotationsProvider annotations={ dataHubProposal }>
      <DataHubFields />
    </FormAnnotationsProvider>
  )
}

// ---------------------------------------------------------------------------
// Side-by-side comparison
// ---------------------------------------------------------------------------

/** Before and after rendered side by side for direct visual comparison */
export const SideBySideClassDefinition: Story = {
  name: 'Side-by-side — Class Definition',
  render: () => (
    <Flex gap={ 24 }>
      <div style={ { flex: 1 } }>
        <Text
          strong
          style={ { display: 'block', marginBottom: 12, fontSize: 14 } }
        >Before (current state)</Text>
        <FormAnnotationsProvider annotations={ {} }>
          <ClassDefinitionFields />
        </FormAnnotationsProvider>
      </div>
      <div style={ { flex: 1 } }>
        <Text
          strong
          style={ { display: 'block', marginBottom: 12, fontSize: 14 } }
        >After (agent proposal)</Text>
        <FormAnnotationsProvider annotations={ classDefinitionProposal }>
          <ClassDefinitionFields />
        </FormAnnotationsProvider>
      </div>
    </Flex>
  )
}

/** Before and after for data hub config */
export const SideBySideDataHub: Story = {
  name: 'Side-by-side — Data Hub Config',
  render: () => (
    <Flex gap={ 24 }>
      <div style={ { flex: 1 } }>
        <Text
          strong
          style={ { display: 'block', marginBottom: 12, fontSize: 14 } }
        >Before (current state)</Text>
        <FormAnnotationsProvider annotations={ {} }>
          <DataHubFields />
        </FormAnnotationsProvider>
      </div>
      <div style={ { flex: 1 } }>
        <Text
          strong
          style={ { display: 'block', marginBottom: 12, fontSize: 14 } }
        >After (agent proposal)</Text>
        <FormAnnotationsProvider annotations={ dataHubProposal }>
          <DataHubFields />
        </FormAnnotationsProvider>
      </div>
    </Flex>
  )
}
