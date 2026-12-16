/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { cropToHotspot, defaultCrop, enforceRatio, hotspotToCrop } from './crop-converter'

const hotspot = (x: number, y: number, width: number, height: number): ReturnType<typeof cropToHotspot> =>
  ({ id: 1, x, y, width, height, type: 'hotspot' })

const ratioOf = (spot: { width: number, height: number }): number => spot.width / spot.height

describe('crop converter', () => {
  describe('enforceRatio', () => {
    it('leaves the hotspot alone without a (positive) ratio', () => {
      const spot = hotspot(10, 10, 50, 20)

      expect(enforceRatio(spot)).toBe(spot)
      expect(enforceRatio(spot, 16)).toBe(spot)
      expect(enforceRatio(spot, 0, 9)).toBe(spot)
      expect(enforceRatio(spot, 16, -9)).toBe(spot)
    })

    it('narrows a hotspot that is too wide, keeping its height', () => {
      const result = enforceRatio(hotspot(0, 0, 60, 20), 1, 1)

      expect(result).toEqual(hotspot(0, 0, 20, 20))
    })

    it('shortens a hotspot that is too tall, keeping its width', () => {
      const result = enforceRatio(hotspot(0, 0, 20, 60), 2, 1)

      expect(result).toEqual(hotspot(0, 0, 20, 10))
    })

    it('expresses the ratio in percent of a non-square image', () => {
      // 1:1 on a 2:1 image is half as wide in percent as it is high.
      const result = enforceRatio(hotspot(0, 0, 40, 40), 1, 1, 2)

      expect(ratioOf(result)).toBeCloseTo(0.5)
    })

    it('tolerates a ratio within 0.001', () => {
      const spot = hotspot(0, 0, 40.0004, 40)

      expect(enforceRatio(spot, 1, 1)).toBe(spot)
    })
  })

  describe('cropToHotspot', () => {
    it('maps a percentage crop onto the hotspot', () => {
      expect(cropToHotspot({ cropLeft: 10, cropTop: 5, cropWidth: 30, cropHeight: 40, cropPercent: true }))
        .toEqual(hotspot(10, 5, 30, 40))
    })

    it('treats missing crop edges as 0', () => {
      expect(cropToHotspot({ cropPercent: true })).toEqual(hotspot(0, 0, 0, 0))
    })

    it('enforces the configured ratio on the stored crop', () => {
      expect(ratioOf(cropToHotspot({ cropLeft: 0, cropTop: 0, cropWidth: 60, cropHeight: 20, cropPercent: true }, 1, 1))).toBeCloseTo(1)
    })

    it.each([
      ['no crop', undefined],
      ['a null crop', null],
      ['an empty crop', {}]
    ])('starts from a centred 80%% hotspot for %s', (_label, crop) => {
      expect(cropToHotspot(crop)).toEqual(hotspot(10, 10, 80, 80))
    })

    it('falls back to the default hotspot for a pixel crop, which is not supported', () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

      expect(cropToHotspot({ cropLeft: 100, cropTop: 100, cropWidth: 400, cropHeight: 300, cropPercent: false })).toEqual(hotspot(10, 10, 80, 80))
      expect(consoleError).toHaveBeenCalledWith('Crop is only supported with cropPercent')
      consoleError.mockRestore()
    })
  })

  describe('default hotspot', () => {
    it('is 80% on a side for a landscape ratio, centred, with the ratio kept', () => {
      const result = cropToHotspot(undefined, 16, 9)

      expect(result.width).toBe(80)
      expect(ratioOf(result)).toBeCloseTo(16 / 9)
      expect(result.x).toBeCloseTo(10)
      expect(result.y).toBeCloseTo((100 - result.height) / 2)
    })

    it('is 80% high for a portrait ratio', () => {
      const result = cropToHotspot(undefined, 9, 16)

      expect(result.height).toBe(80)
      expect(ratioOf(result)).toBeCloseTo(9 / 16)
    })

    it('stays within the image for an extreme ratio on a narrow image', () => {
      // 1:1 on a 1:4 image needs four times the width in percent.
      const result = cropToHotspot(undefined, 1, 1, 0.25)

      expect(result.width).toBeLessThanOrEqual(100)
      expect(result.height).toBeLessThanOrEqual(100)
      expect(ratioOf(result)).toBeCloseTo(4)
    })

    it('caps the height at 100% for an extreme portrait ratio', () => {
      const result = cropToHotspot(undefined, 1, 1, 4)

      expect(result.height).toBeLessThanOrEqual(100)
      expect(ratioOf(result)).toBeCloseTo(0.25)
    })
  })

  describe('hotspotToCrop', () => {
    // A percentage crop is stored in whole percent: a precise crop loses its fractions when it
    // passes through the crop modal (which converts the stored crop back and forth on open).
    it('stores the hotspot as a percentage crop rounded to whole percent', () => {
      expect(hotspotToCrop(hotspot(10.4, 5.6, 33.33, 66.5))).toEqual({
        cropLeft: 10,
        cropTop: 6,
        cropWidth: 33,
        cropHeight: 67,
        cropPercent: true
      })
    })

    it('round-trips a whole-percent crop unchanged', () => {
      const crop = { cropLeft: 10, cropTop: 5, cropWidth: 30, cropHeight: 40, cropPercent: true }

      expect(hotspotToCrop(cropToHotspot(crop))).toEqual(crop)
    })
  })

  it('offers the default hotspot as a crop', () => {
    expect(defaultCrop()).toEqual({ cropLeft: 10, cropTop: 10, cropWidth: 80, cropHeight: 80, cropPercent: true })
    expect(defaultCrop(16, 9)).toEqual(expect.objectContaining({ cropWidth: 80, cropHeight: 45, cropPercent: true }))
  })
})
