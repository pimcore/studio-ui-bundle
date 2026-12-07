/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useState } from 'react'
import { Form, Input } from 'antd'
import { Accordion } from '@Pimcore/components/accordion/accordion'
import { Flex } from '@Pimcore/components/flex/flex'
import { useTranslation } from 'react-i18next'
import { Switch } from '@Pimcore/components/switch/switch'
import { Select } from '@Pimcore/components/select/select'
import { useSettings } from '@Pimcore/modules/app/settings/hooks/use-settings'
import { usePerspectives } from '@Pimcore/modules/perspectives/hooks/use-perspectives'
import { useRoleHelper } from '@Pimcore/modules/user/roles/hooks/use-roles-helper'
import { useLanguageLookup } from '@Pimcore/modules/translations/hooks/use-language-lookup'
import { SendInvitationButton } from '../send-invitation-button/send-invitation-button'

interface ICustomisationAccordion {
  isAdmin?: boolean
  userId?: number
  email?: string | null
  lastLogin?: number | null
  active?: boolean | null
  hasUnsavedChanges?: boolean
  /** shown below the email */
  emailPasswordField?: React.ReactNode
}
const CustomisationAccordion = (
  { isAdmin, userId, email, lastLogin, active, hasUnsavedChanges, emailPasswordField, ...props }: ICustomisationAccordion
): React.JSX.Element => {
  const { t } = useTranslation()
  const { availableAdminLanguages, validLocales } = useSettings()
  const { getDisplayName } = useLanguageLookup()
  const [roleOptions, setRoleOptions] = useState<any[]>([])
  const [perspectiveOptions, setPerspectiveOptions] = useState<any[]>([])

  const { getRoleCollection } = useRoleHelper()
  const { getPerspectiveConfigCollection } = usePerspectives()

  const sortByLabel = (values: Array<string | number>, options: Array<{ value: string | number, label: string }>): Array<string | number> => {
    const labelMap = new Map(options.map((o) => [o.value, o.label ?? '']))
    return [...values].sort((a, b) => (labelMap.get(a) ?? '').localeCompare(labelMap.get(b) ?? ''))
  }

  useEffect(() => {
    if (perspectiveOptions.length === 0) {
      getPerspectiveConfigCollection().then((data) => {
        if (data === undefined) {
          return
        }

        setPerspectiveOptions(
          data.items.map((item) => ({
            value: item.id,
            label: item.name
          })).sort((a, b) => (a.label ?? '').localeCompare(b.label ?? ''))
        )
      }).catch((error) => {
        console.error('Error fetching perspective config collection:', error)
      })
    }

    if (roleOptions.length === 0) {
      getRoleCollection().then((data) => {
        if (data === undefined) {
          return
        }
        setRoleOptions(data.items.map((item) => ({
          value: item.id,
          label: item.name
        })).sort((a, b) => (a.label ?? '').localeCompare(b.label ?? '')))
      }).catch((error) => {
        console.error('Error fetching role collection:', error)
      })
    }
  }, [])

  const validLocalesOptions = [{ value: '', label: '(system)' },
    ...Object.entries(validLocales as Record<string, string>).map(([key, value]) => ({
      value: key,
      label: value
    })).sort((a, b) => a.label.localeCompare(b.label))]

  const content = [
    {
      key: '1',
      title: <>{ t('user-management.customisation') }</>,
      children: <>
        <Form.Item
          label={ t('user-management.firstname') }
          name="firstname"
        >
          <Input />
        </Form.Item>

        <Form.Item
          label={ t('user-management.lastname') }
          name="lastname"
        >
          <Input />
        </Form.Item>

        {/* the invitation sits beside the address it is sent to, as in the Classic UI */}
        <Flex
          align="flex-end"
          className="m-b-normal"
          gap="small"
        >
          <Form.Item
            className="w-full m-b-none"
            label={ t('user-management.email') }
            name="email"
          >
            <Input type={ 'email' } />
          </Form.Item>

          {userId !== undefined && (
            <SendInvitationButton
              active={ active }
              email={ email }
              hasUnsavedChanges={ hasUnsavedChanges }
              lastLogin={ lastLogin }
              userId={ userId }
            />
          )}
        </Flex>

        {emailPasswordField}

        <Form.Item
          label={ t('user-management.language') }
          name="language"
        >
          <Select
            optionFilterProp="label"
            options={ availableAdminLanguages.map((language: string) => ({
              value: language,
              label: getDisplayName(language)
            })).sort((a, b) => (a.label ?? 'UNKNOWN').localeCompare(b.label ?? 'UNKNOWN')) }
            placeholder={ t('user-management.language') }
            showSearch
          />
        </Form.Item>

        {isAdmin === false
          ? (
            <Form.Item
              label={ t('user-management.roles') }
              name="roles"
              normalize={ (values: Array<string | number>) => sortByLabel(values, roleOptions as Array<{ value: string | number, label: string }>) }
            >
              <Select
                mode="multiple"
                options={ roleOptions }
                placeholder={ t('user-management.roles') }
              ></Select>
            </Form.Item>
            )
          : null }

        <Form.Item
          label={ t('user-management.perspectives') }
          name="perspectives"
          normalize={ (values: Array<string | number>) => sortByLabel(values, perspectiveOptions as Array<{ value: string | number, label: string }>) }
        >
          <Select
            mode="multiple"
            options={ perspectiveOptions }
            placeholder={ t('user-management.perspectives') }
          ></Select>
        </Form.Item>

        <Form.Item
          label={ t('user-management.dateTime') }
          name="dateTimeLocale"
        >
          <Select
            optionFilterProp="label"
            options={ validLocalesOptions }
            placeholder={ t('user-management.dateTime') }
            showSearch
          />
        </Form.Item>

        <Form.Item
          name="welcomeScreen"
          style={ { marginBottom: '0' } }
        >
          <Switch
            labelRight={ t('user-management.welcomeScreen') }
            size={ 'small' }
          />
        </Form.Item>

        <Form.Item
          name="memorizeTabs"
          style={ { marginBottom: '0' } }
        >
          <Switch
            labelRight={ t('user-management.memorizeTabs') }
            size={ 'small' }
          />
        </Form.Item>

        <Form.Item
          name="allowDirtyClose"
          style={ { marginBottom: '0' } }
        >
          <Switch
            labelRight={ t('user-management.allowDirtyClose') }
            size={ 'small' }
          />
        </Form.Item>

        <Form.Item
          name="closeWarning"
          style={ { marginBottom: '0' } }
        >
          <Switch
            labelRight={ t('user-management.closeWarning') }
            size={ 'small' }
          />
        </Form.Item>
      </>
    }
  ]

  return (
    <Accordion
      activeKey={ '1' }
      bordered
      items={ content }
      size={ 'small' }
    />
  )
}
export { CustomisationAccordion }
