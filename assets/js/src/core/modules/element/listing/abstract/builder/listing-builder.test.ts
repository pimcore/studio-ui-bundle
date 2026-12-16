/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type AbstractDecorator, type AbstractDecoratorProps } from '@Pimcore/modules/element/listing/decorators/abstract-decorator'
import { type IListingBuilder, ListingBuilder } from './listing-builder'

type TraceProps = AbstractDecoratorProps & { trace: string[], configs: Record<string, unknown> }

// A decorator that records its name (and the config it received) in the composed props.
const tracing = (name: string): jest.MockedFunction<AbstractDecorator> => jest.fn((props, config) => {
  const traced = props as TraceProps
  return {
    ...traced,
    trace: [...traced.trace, name],
    configs: { ...traced.configs, [name]: config }
  } satisfies TraceProps as AbstractDecoratorProps
})

const baseProps = (): AbstractDecoratorProps => {
  const props: TraceProps = { trace: [], configs: {} } as unknown as TraceProps
  return props
}

const buildTrace = (builder: Pick<IListingBuilder, 'build'>, config?: Parameters<IListingBuilder['build']>[0]['config']): TraceProps =>
  builder.build({ props: baseProps(), config }) as TraceProps

describe('ListingBuilder', () => {
  describe('ordering', () => {
    it('applies decorators by ascending priority, defaulting to 0', () => {
      const builder = new ListingBuilder()
        .addDecorator({ name: 'late', priority: 10, decorator: tracing('late') })
        .addDecorator({ name: 'default', decorator: tracing('default') })
        .addDecorator({ name: 'early', priority: -5, decorator: tracing('early') })

      expect(buildTrace(builder).trace).toEqual(['early', 'default', 'late'])
      expect(builder.getDecorator('default')!.priority).toBe(0)
    })

    it('keeps insertion order for equal priorities', () => {
      const builder = new ListingBuilder()
        .addDecorator({ name: 'a', decorator: tracing('a') })
        .addDecorator({ name: 'b', decorator: tracing('b') })
        .addDecorator({ name: 'c', decorator: tracing('c') })

      expect(buildTrace(builder).trace).toEqual(['a', 'b', 'c'])
    })

    it('feeds each decorator the props the previous one returned', () => {
      const first = tracing('first')
      const second = tracing('second')
      const builder = new ListingBuilder()
        .addDecorator({ name: 'first', decorator: first })
        .addDecorator({ name: 'second', decorator: second })

      buildTrace(builder)

      expect((second.mock.calls[0][0] as TraceProps).trace).toEqual(['first'])
    })
  })

  describe('override', () => {
    it('replaces the decorator function and config but keeps the position', () => {
      const replacement = tracing('replacement')
      const builder = new ListingBuilder()
        .addDecorator({ name: 'a', decorator: tracing('a') })
        .addDecorator({ name: 'b', decorator: tracing('b'), config: { old: true } })
        .addDecorator({ name: 'c', decorator: tracing('c') })
        .overrideDecorator({ name: 'b', decorator: replacement, config: { new: true } })

      const result = buildTrace(builder)

      expect(result.trace).toEqual(['a', 'replacement', 'c'])
      expect(result.configs.replacement).toEqual({ new: true })
    })

    it('keeps unspecified fields of the overridden decorator', () => {
      const builder = new ListingBuilder()
        .addDecorator({ name: 'b', priority: 3, decorator: tracing('b'), config: { kept: true } })
        .overrideDecorator({ name: 'b' })

      expect(builder.getDecorator('b')).toEqual(expect.objectContaining({ priority: 3, config: { kept: true } }))
    })

    it('re-sorts when the override changes the priority', () => {
      const builder = new ListingBuilder()
        .addDecorator({ name: 'a', decorator: tracing('a') })
        .addDecorator({ name: 'b', decorator: tracing('b') })
        .overrideDecorator({ name: 'a', priority: 5 })

      expect(buildTrace(builder).trace).toEqual(['b', 'a'])
    })

    it('throws for an unknown decorator', () => {
      expect(() => new ListingBuilder().overrideDecorator({ name: 'missing' }))
        .toThrow('Decorator with name "missing" not found.')
    })
  })

  it('removes a decorator by name', () => {
    const builder = new ListingBuilder()
      .addDecorator({ name: 'a', decorator: tracing('a') })
      .addDecorator({ name: 'b', decorator: tracing('b') })
      .removeDecorator('a')

    expect(builder.getDecorators().map((d) => d.name)).toEqual(['b'])
    expect(builder.getDecorator('a')).toBeUndefined()
    expect(buildTrace(builder).trace).toEqual(['b'])
  })

  describe('build config', () => {
    it('skips a decorator that is disabled in the build config', () => {
      const builder = new ListingBuilder()
        .addDecorator({ name: 'a', decorator: tracing('a') })
        .addDecorator({ name: 'b', decorator: tracing('b') })

      expect(buildTrace(builder, { a: { enabled: false } }).trace).toEqual(['b'])
      expect(buildTrace(builder, { a: { enabled: true } }).trace).toEqual(['a', 'b'])
    })

    it('merges the build config over the decorator config, key by key', () => {
      const builder = new ListingBuilder()
        .addDecorator({ name: 'a', decorator: tracing('a'), config: { mode: 'single', elementType: 'asset' } })

      expect(buildTrace(builder, { a: { config: { mode: 'multiple' } } }).configs.a)
        .toEqual({ mode: 'multiple', elementType: 'asset' })
    })

    it('passes undefined rather than an empty config', () => {
      const builder = new ListingBuilder().addDecorator({ name: 'a', decorator: tracing('a') })

      const result = buildTrace(builder, { a: { config: {} } })

      expect('a' in result.configs).toBe(true)
      expect(result.configs.a).toBeUndefined()
    })
  })

  describe('copy', () => {
    it('produces an independent builder with the same decorators in the same order', () => {
      const original = new ListingBuilder()
        .addDecorator({ name: 'a', priority: 2, decorator: tracing('a') })
        .addDecorator({ name: 'b', priority: 1, decorator: tracing('b') })

      const copy = original.copy()
      copy.removeDecorator('a').addDecorator({ name: 'c', decorator: tracing('c') })

      expect(buildTrace(original).trace).toEqual(['b', 'a'])
      expect(buildTrace(copy).trace).toEqual(['c', 'b'])
    })

    it('does not share decorator entries with the original', () => {
      const original = new ListingBuilder().addDecorator({ name: 'a', decorator: tracing('a'), config: { x: 1 } })
      const copy = original.copy()

      copy.overrideDecorator({ name: 'a', config: { x: 2 } })

      expect(original.getDecorator('a')!.config).toEqual({ x: 1 })
    })
  })
})
