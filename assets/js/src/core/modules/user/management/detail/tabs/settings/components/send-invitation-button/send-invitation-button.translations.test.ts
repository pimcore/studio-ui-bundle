/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import fs from 'fs'
import path from 'path'
import i18next, { type TFunction } from 'i18next'
import yaml from 'js-yaml'
import { getErrorMessage } from '@Pimcore/modules/app/error-handler/utils/get-error-message'

/** The English locale file, at the repository root above `assets/js/src`. */
const ENGLISH_TRANSLATIONS = path.resolve(
  __dirname,
  '../../../../../../../../../../../../translations/studio.en.yaml'
)

/**
 * The error keys the invitation endpoint of the Studio backend answers with
 * (`HttpResponseErrorKeys::INVITATION_*`). The error dialog shows `t('error.' + errorKey)`, so a
 * key without an English text reaches the admin as the raw key.
 */
const INVITATION_ERROR_KEYS = [
  'error_invitation_as_admin_non_admin_user',
  'error_invitation_no_email',
  'error_invitation_user_inactive',
  'error_invitation_no_main_domain'
]

describe('SendInvitationButton error texts', () => {
  let t: TFunction

  beforeAll(async () => {
    const resources = yaml.load(fs.readFileSync(ENGLISH_TRANSLATIONS, 'utf8')) as Record<string, string>
    const i18n = i18next.createInstance()

    // The same separators as the Studio i18n setup: keys like `error.foo` are flat, not nested.
    await i18n.init({
      lng: 'en',
      resources: { en: { translation: resources } },
      keySeparator: false
    })

    t = i18n.t
  })

  it.each(INVITATION_ERROR_KEYS)('shows an English text, not the raw key, for %s', (errorKey) => {
    const message = getErrorMessage({ errorKey }, t)

    expect(message).not.toBe(`error.${errorKey}`)
    expect(message.trim()).not.toBe('')
  })

  it('tells the admin that the main domain is missing in the system settings', () => {
    expect(getErrorMessage({ errorKey: 'error_invitation_no_main_domain' }, t))
      .toBe('An invitation cannot be sent because no main domain is set in the system settings')
  })
})
