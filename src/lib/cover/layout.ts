import { contentWidth, leftMargin, type Box, type LayoutMetrics } from '@/lib/layout'

export interface CoverLayout {
  /** The cover photo, fitted inside the photo area and centred; null without a photo. */
  photo: Box | null
  /** One-line boxes, text centred horizontally inside each. */
  title: Box
  period: Box
  line: Box
}

/** The photo area is inset this much on each side of the content so the cover breathes. */
const PHOTO_INSET = 20
const PHOTO_AREA_TOP = 45
const PHOTO_AREA_H = 130
const TITLE_H = 16
const SUB_H = 9
const GAP_PHOTO_TEXT = 14
const GAP_TEXT = 3

/**
 * Front cover: a photo centred in the upper part, then the title, the period and
 * one free line under it. Without a photo the text block sits at the page's middle.
 * Uses page 1's margins, so a binding gutter is respected.
 */
export function coverLayout(m: LayoutMetrics, photoAspect: number | null): CoverLayout {
  const left = leftMargin(m, 0)
  const W = contentWidth(m)
  const areaX = left + PHOTO_INSET
  const areaW = W - 2 * PHOTO_INSET

  let photo: Box | null = null
  if (photoAspect !== null) {
    let w = areaW
    let h = w / photoAspect
    if (h > PHOTO_AREA_H) {
      h = PHOTO_AREA_H
      w = h * photoAspect
    }
    photo = { x: areaX + (areaW - w) / 2, y: PHOTO_AREA_TOP + (PHOTO_AREA_H - h) / 2, w, h }
  }

  const blockH = TITLE_H + GAP_TEXT + SUB_H + GAP_TEXT + SUB_H
  const titleY = photo ? PHOTO_AREA_TOP + PHOTO_AREA_H + GAP_PHOTO_TEXT : m.pageH / 2 - blockH / 2
  const title: Box = { x: areaX, y: titleY, w: areaW, h: TITLE_H }
  const period: Box = { x: areaX, y: title.y + TITLE_H + GAP_TEXT, w: areaW, h: SUB_H }
  const line: Box = { x: areaX, y: period.y + SUB_H + GAP_TEXT, w: areaW, h: SUB_H }
  return { photo, title, period, line }
}
