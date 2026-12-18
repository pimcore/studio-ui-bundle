import { defineConfig, rspack } from '@rsbuild/core'
import { pluginReact } from '@rsbuild/plugin-react'
import { pluginBabel } from '@rsbuild/plugin-babel';
import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
import { pluginGenerateEntrypoints } from './bundler/plugins/entrypoints-generate';
import { pluginWriteBuildId } from './bundler/plugins/write-build-id';
import { pluginSvgr } from '@rsbuild/plugin-svgr';
import path from 'path'
import fs from 'fs';
import { getBuildGroupId } from './bundler/build-id';
import packages from './package.json'
import { usesPropertyInjection } from './bundler/uses-property-injection.cjs'

const buildGroupId = getBuildGroupId();
const buildId = `${buildGroupId}-app`;
const buildPath = path.resolve(__dirname, '..', 'public', 'build', buildId);

if (!fs.existsSync(buildPath)) {
  fs.mkdirSync(buildPath, { recursive: true });
}

let nodeEnv = process.env.NODE_ENV;
let env: 'development' | 'production' = 'production';

const isDevServer = nodeEnv === 'dev-server';
if (nodeEnv !== env) {
  env = 'development';
  process.env.NODE_ENV = 'development';
}

export default defineConfig({
  mode: env,
  server: {
    port: 3031,
  },
  dev: {
    ...(!isDevServer ? {assetPrefix: '/bundles/pimcorestudioui/build/' + buildId} : {}),
    writeToDisk: !isDevServer,
    lazyCompilation: false,
  },
  source: {
    entry: {
      main: './js/src/core/main.ts',
      documentEditorIframe: './js/src/core/modules/document/editor/shared-tab-manager/tabs/edit/iframe-app/main.ts'
    },
    decorators: {
      version: 'legacy'
    }
  },
  output: {
    manifest: true,
    assetPrefix: '/bundles/pimcorestudioui/build/' + buildId,
    distPath: {
      root: buildPath
    },
  },
  tools: {
    bundlerChain: (chain, { env }) => {
      chain.output.uniqueName('pimcore_studio_ui_bundle_core');
    },
    rspack: {
      plugins: [
        new rspack.BannerPlugin({
          banner: `
            /**
             * This source file is available under the terms of the
             * Pimcore Open Core License (POCL)
             * Full copyright and license information is available in
             * LICENSE.md which is distributed with this source code.
             *
             *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
             *  @license    Pimcore Open Core License (POCL)
             */
          `
        })
      ]
    }
  },
  plugins: [
    pluginWriteBuildId({ buildId: buildGroupId }),
    pluginGenerateEntrypoints(),
    pluginReact(),
    pluginBabel({
      include: /\.(?:jsx|tsx)$/,
      exclude: usesPropertyInjection,
      babelLoaderOptions(opts) {
        opts.plugins?.unshift([
          'babel-plugin-react-compiler',
          {
            compilationMode: 'annotation'
          },
        ]);
      },
    }),
    pluginSvgr({
      svgrOptions: {
        icon: true,
        typescript: true,
      }
    }),
    pluginModuleFederation({
      name: 'pimcore_studio_ui_bundle_core',
      dts: false,
      remotes: {
        '@sdk': `promise new Promise(resolve => {
          const studioUIBundleRemoteUrl = window.StudioUIBundleRemoteUrl
          const script = document.createElement('script')
          script.src = studioUIBundleRemoteUrl
          script.onload = () => {
            const proxy = {
              get: (request) => window['pimcore_studio_ui_bundle'].get(request),
              init: (...arg) => {
                try {
                  return window['pimcore_studio_ui_bundle'].init(...arg)
                } catch(e) {
                  console.log('remote container already initialized')
                }
              }
            }
            resolve(proxy)
          }
          document.head.appendChild(script);
        })
        `,
      },
      shared: {
        ...packages.dependencies,
        classnames: {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies.classnames
        },
        react: {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies.react
        },
        'react-dom': {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies['react-dom']
        },
        'inversify': {
          eager: true,
          requiredVersion: packages.dependencies.inversify
        },
        'dayjs': {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies.dayjs
        },
        'antd': {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies.antd
        },
        '@ant-design/colors': {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies['@ant-design/colors']
        },
        'reflect-metadata': {
          singleton: true,
          eager: true,
          requiredVersion: false
        },
        '@uiw/react-codemirror': {
          singleton: true,
          eager: true,
          requiredVersion: packages.dependencies['@uiw/react-codemirror']
        }
      }
    })
  ]
})
