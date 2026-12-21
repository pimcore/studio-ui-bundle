/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

const fs = require('node:fs');

const PROPERTY_INJECTION = /^[ \t]*@(?:inject|multiInject)\(/m;

/**
 * Whether a source file injects services into class properties (`@inject(id) prop: Type`).
 *
 * Inversify 8 only accepts the TypeScript flavour of legacy property decorators (no descriptor argument). Babel's
 * legacy decorator transform, which the React Compiler loader applies to every .tsx file, hands the decorator a
 * property descriptor instead and Inversify throws "Found an @inject decorator in a non setter property method"
 * while the module loads. Such files are excluded from the Babel loader so SWC compiles them like the .ts files.
 * None of them use the React Compiler (it only runs on functions annotated with 'use memo').
 */
function usesPropertyInjection(file) {
  try {
    return PROPERTY_INJECTION.test(fs.readFileSync(file, 'utf8'));
  } catch {
    return false;
  }
}

module.exports = { usesPropertyInjection };
