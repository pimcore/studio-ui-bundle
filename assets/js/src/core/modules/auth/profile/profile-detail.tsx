/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useCallback, useEffect, useState } from 'react'
import { Form } from '@Pimcore/components/form/form'
import { Col, Input, Row } from 'antd'
import { Accordion } from '@Pimcore/components/accordion/accordion'
import { Switch } from '@Pimcore/components/switch/switch'
import { useTranslation } from 'react-i18next'
import { Select } from '@Pimcore/components/select/select'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { generatePassword } from '@Pimcore/modules/user/management/detail/tabs/settings/settings-helper'
import { UserAvatar } from '@Pimcore/modules/user/management/detail/tabs/settings/components/user-avatar'
import { AppearanceBrandingAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/appearance-branding-accordion'
import { useSettings } from '@Pimcore/modules/app/settings/hooks/use-settings'
import {
  EditorSettingsAccordion
} from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/editor-settings-accordion'
import { KeyBindings, type KeyBinding } from '@Pimcore/modules/user/management/detail/tabs/key-bindings/key-bindings'
import { useUserDraft } from '@Pimcore/modules/auth/hooks/use-user-draft'
import { debounce } from 'lodash'
import { Content } from '@Pimcore/components/content/content'
import { type ModifiedCell } from '@Pimcore/modules/auth/hooks/use-trackable-changes'
import { useLanguageLookup } from '@Pimcore/modules/translations/hooks/use-language-lookup'
import { useUserHelper } from '@Pimcore/modules/auth/hooks/use-user-helper'
import { useMergedKeyBindings } from '@Pimcore/modules/user/hooks/use-merged-keybindings'
import { TwoFactorAccordion } from '@Pimcore/modules/auth/profile/two-factor-accordion/two-factor-accordion'
import { WelcomeScreenFields } from '@Pimcore/modules/auth/profile/welcome-screen-fields/welcome-screen-fields'

interface IProfileDetail {
  id: number
  resetPassword?: boolean
}

const ProfileDetail = ({ id, resetPassword = false }: IProfileDetail): React.JSX.Element => {
  const [form] = Form.useForm()
  const { t } = useTranslation()
  const { availableAdminLanguages, validLocales } = useSettings()
  const { getDisplayName } = useLanguageLookup()
  const { user, setModifiedCells } = useUserDraft()
  const { mergedKeyBindings } = useMergedKeyBindings(user?.keyBindings)
  const [keyBindingsModified, setKeyBindingsModified] = useState(false)
  const { updateUserImageInState } = useUserHelper()

  const [passwordType, setPasswordType] = useState<'text' | 'password'>('password')

  const email: string | null | undefined = Form.useWatch('email', form)
  const isEmailChanged = (email ?? user?.email ?? '') !== (user?.email ?? '')

  const validLocalesOptions = [{ value: '', label: '(system)' },
    ...Object.entries(validLocales as Record<string, string>).map(([key, value]) => ({
      value: key,
      label: value
    }))]

  useEffect(() => {
    if (user?.modified === false) {
      form.setFieldsValue({
        firstname: user?.firstname,
        lastname: user?.lastname,
        email: user?.email,
        language: user?.language,
        dateTimeLocale: user?.dateTimeLocale ?? '',
        memorizeTabs: user?.memorizeTabs,
        welcomeScreen: user?.welcomeScreen,
        welcomeScreenTarget: user?.welcomeScreenTarget,
        keyBindings: user?.keyBindings,
        contentLanguages: user?.contentLanguages,
        theme: user?.theme,
        password: '',
        passwordConfirmation: '',
        oldPassword: '',
        emailPassword: ''
      })

      setKeyBindingsModified(false)
    }
  }, [user?.modified, user?.email]) // the email can also be saved in User Management

  const handleOnChangeKeyBindings = (name: string, code: object): void => {
    let modifiedKeyBindings: KeyBinding[] = Array.isArray(user?.modifiedCells?.keyBindings)
      ? user?.modifiedCells?.keyBindings
      : []

    modifiedKeyBindings = modifiedKeyBindings.some((keyBinding) => keyBinding.action === name)
      ? modifiedKeyBindings.map((keyBinding) =>
          keyBinding.action === name ? { ...keyBinding, ...code } : keyBinding
        )
      : [...modifiedKeyBindings, { action: name, ...code }]

    setModifiedCells({ keyBindings: modifiedKeyBindings })
    setKeyBindingsModified(true)
  }

  const handleOnResetKeyBindings = (items): void => {
    setModifiedCells({ keyBindings: items })
    setKeyBindingsModified(false)
  }

  const onValuesChange = useCallback(
    debounce((changedValues, allValues) => {
      setModifiedCells(changedValues as ModifiedCell)
    }, 300),
    [setModifiedCells, form]
  )

  if (Object.keys(user).length === 0) {
    return <Content none></Content>
  }

  return (
    <Form
      form={ form }
      layout="vertical"
      onValuesChange={ onValuesChange }
    >
      <Row gutter={ [10, 10] }>
        <Col span={ 8 }>
          <Accordion
            activeKey={ '1' }
            bordered
            items={ [
              {
                key: '1',
                title: <>{t('user-management.general')}</>,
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

                  <Form.Item
                    label={ t('user-management.email') }
                    name="email"
                  >
                    <Input type={ 'email' } />
                  </Form.Item>

                  {isEmailChanged && (
                    <Form.Item
                      label={ t('user-profile.current-password') }
                      name={ 'emailPassword' }
                    >
                      <Input.Password autoComplete={ 'current-password' } />
                    </Form.Item>
                  )}

                  <Form.Item
                    label={ t('user-management.language') }
                    name="language"
                  >
                    <Select
                      options={ availableAdminLanguages.map((language: string) => ({
                        value: language,
                        label: getDisplayName(language)
                      })) }
                      placeholder={ t('user-management.language') }
                    />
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

                  <WelcomeScreenFields />

                  <Form.Item
                    name="memorizeTabs"
                  >
                    <Switch labelRight={ t('user-management.memorizeTabs') } />
                  </Form.Item>
                </>
              }
            ]
            }
            size={ 'small' }
          />
        </Col>
        <Col span={ 6 }>
          <UserAvatar
            onUserImageChanged={ updateUserImageInState }
            user={ user }
          />
          <AppearanceBrandingAccordion user={ user } />
        </Col>
        <Col span={ 14 }>
          <Accordion
            activeKey={ '2' }
            bordered
            items={ [
              {
                key: '2',
                title: <>{t('user-profile.change-password')}</>,
                children: <>
                  {!resetPassword && (
                    <Form.Item
                      label={ t('user-profile.password-old') }
                      name={ 'oldPassword' }
                    >
                      <Input.Password />
                    </Form.Item>
                  )}

                  <Form.Item
                    label={ t('user-profile.password-new') }
                    name={ 'password' }
                    rules={ [{ min: 10 }] }
                  >
                    <Input
                      onKeyDown={ () => { setPasswordType('password') } }
                      suffix={ <IconButton
                        icon={ { value: 'locked' } }
                        onClick={ () => {
                          const newPassword = generatePassword()
                          form.setFieldValue('password', newPassword)
                          setModifiedCells({ password: newPassword })
                          setPasswordType('text')
                        } }
                        title={ t('user-management.generate-password') }
                        variant={ 'minimal' }
                               /> }
                      type={ passwordType }
                    />
                  </Form.Item>
                  <Form.Item
                    dependencies={ ['password'] }
                    label={ t('user-profile.password-repeat') }
                    name={ 'passwordConfirmation' }
                    rules={ [{ min: 10 }, ({ getFieldValue }) => ({
                      async validator (_, value) {
                        if (value.length <= 0 || getFieldValue('password') === value) {
                          await Promise.resolve(); return
                        }
                        return await Promise.reject(new Error(t('user-profile.password-repeat-error')))
                      }
                    })] }
                  >
                    <Input.Password />
                  </Form.Item>
                </>
              }
            ]
            }
            size={ 'small' }
          />
        </Col>
        <Col span={ 14 }>
          <TwoFactorAccordion />
        </Col>
        <Col span={ 14 }>
          <EditorSettingsAccordion
            data={ user?.contentLanguages }
            onChange={ (languages) => { setModifiedCells({ contentLanguages: languages }) } }
          />
        </Col>
      </Row>
      <Row
        className={ 'm-t-extra-large' }
        gutter={ [10, 10] }
      >
        <Col span={ 24 }>
          <KeyBindings
            modified={ keyBindingsModified }
            onChange={ handleOnChangeKeyBindings }
            onResetKeyBindings={ handleOnResetKeyBindings }
            values={ mergedKeyBindings }
          />
        </Col>
      </Row>
    </Form>
  )
}

export { ProfileDetail }
