import { memo } from 'react'
import { gutterSide, pageNumberAlign, pageNumberBox, titleBox, type Box, type LayoutMetrics, type Page } from '@/lib/layout'
import { formatCaptured } from '@/lib/model/format'
import { underlineYs } from '@/lib/pdf/draw'
import { COMMENT_INSET, COMMENT_PT, DATE_PT, PAGE_NUMBER_PT, TITLE_PT } from '@/lib/text/typography'
import { fitLinesOrTruncate, fitSingleLine, PT_PER_MM, truncateToWidth, type TextMeasurer } from '@/lib/text/measure'

export interface PreviewPhoto {
  thumbUrl: string
  capturedAt: string | null
  comment: string
}

interface Props {
  page: Page
  pageCount: number
  title: string
  photos: Record<string, PreviewPhoto>
  metrics: LayoutMetrics
  measurer: TextMeasurer | null
  selectedId?: string | null
  onPhotoClick?(id: string): void
  /** Replaces the default `paper` surface class, e.g. when a parent already draws the sheet. */
  className?: string
  /** Photos whose comment no longer fits; they get a warning mark on the page. */
  overflowIds?: ReadonlySet<string>
}

const INK = '#222222'
const MUTED = '#777777'
const RULE = '#c8c8c8'
const GUTTER_FILL = '#f1efe9'
const RULE_W = 0.3 / PT_PER_MM // 0.3pt in mm
const pt = (p: number) => p / PT_PER_MM // font-size in mm (viewBox units)

/**
 * One album page drawn in millimetres (viewBox 210×297) from the same layout the
 * PDF uses, so what you see is what prints.
 */
export const PageSvg = memo(function PageSvg({
  page,
  pageCount,
  title,
  photos,
  metrics: m,
  measurer,
  selectedId,
  onPhotoClick,
  className = 'paper',
  overflowIds,
}: Props) {
  const tBox = titleBox(m, page.index)
  const nBox = pageNumberBox(m, page.index)
  const numberAlign = pageNumberAlign(m, page.index)
  const gutter = gutterSide(m, page.index)
  const gutterCx = gutter === 'left' ? m.spineMargin / 2 : m.pageW - m.spineMargin / 2
  const titleSize = title.trim() === '' ? null : (measurer ? fitSingleLine(title, tBox.w, TITLE_PT.max, TITLE_PT.min, measurer) : TITLE_PT.max) ?? TITLE_PT.min

  return (
    <svg
      viewBox={`0 0 ${m.pageW} ${m.pageH}`}
      className={`${className} block h-auto w-full select-none`}
      role="img"
      aria-label={`${page.index + 1}쪽`}
      style={{ fontFamily: 'Pretendard, sans-serif' }}
    >
      <rect x={0} y={0} width={m.pageW} height={m.pageH} fill="#ffffff" />
      {gutter && (
        // Preview only: the spine margin, so it is obvious which edge gets bound. The PDF prints nothing here.
        <g aria-label={`제본 여백 (${gutter === 'left' ? '왼쪽' : '오른쪽'})`}>
          <rect x={gutter === 'left' ? 0 : m.pageW - m.spineMargin} y={0} width={m.spineMargin} height={m.pageH} fill={GUTTER_FILL} />
          <text
            x={gutterCx}
            y={m.pageH / 2}
            fontSize={pt(7)}
            fill={MUTED}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(-90 ${gutterCx} ${m.pageH / 2})`}
          >
            제본
          </text>
        </g>
      )}

      {titleSize === null ? (
        <line x1={tBox.x} y1={tBox.y + tBox.h - 1} x2={tBox.x + tBox.w} y2={tBox.y + tBox.h - 1} stroke={RULE} strokeWidth={RULE_W} />
      ) : (
        <text x={tBox.x + tBox.w / 2} y={tBox.y + tBox.h / 2} fontSize={pt(titleSize)} fill={INK} textAnchor="middle" dominantBaseline="central">
          {measurer ? truncateToWidth(title, tBox.w, titleSize, measurer) : title}
        </text>
      )}
      <text
        x={numberAlign === 'left' ? nBox.x : nBox.x + nBox.w}
        y={nBox.y + nBox.h / 2}
        fontSize={pt(PAGE_NUMBER_PT)}
        fill={MUTED}
        textAnchor={numberAlign === 'left' ? 'start' : 'end'}
        dominantBaseline="central"
      >
        {page.index + 1}/{pageCount}
      </text>

      {page.photos.map((placed) => {
        const photo = photos[placed.id]
        const date = formatCaptured(photo?.capturedAt ?? null)
        const selected = selectedId === placed.id
        const overflow = overflowIds?.has(placed.id) ?? false
        return (
          <g
            key={placed.id}
            onClick={onPhotoClick ? () => onPhotoClick(placed.id) : undefined}
            style={{ cursor: onPhotoClick ? 'pointer' : undefined }}
          >
            {photo?.thumbUrl ? (
              <image
                href={photo.thumbUrl}
                x={placed.photo.x}
                y={placed.photo.y}
                width={placed.photo.w}
                height={placed.photo.h}
                preserveAspectRatio="xMidYMid meet"
              />
            ) : (
              <rect {...placed.photo} fill="#eeeeee" />
            )}
            {selected && (
              <rect
                x={placed.photo.x - 1}
                y={placed.photo.y - 1}
                width={placed.photo.w + 2}
                height={placed.photo.h + 2}
                fill="none"
                stroke="var(--accent-green)"
                strokeWidth={0.8}
              />
            )}
            {overflow && (
              <g aria-label="코멘트가 칸을 넘쳐요">
                <circle cx={placed.photo.x + placed.photo.w - 4} cy={placed.photo.y + 4} r={3.2} fill="var(--warn-foreground)" />
                <text x={placed.photo.x + placed.photo.w - 4} y={placed.photo.y + 4.2} fontSize={4.6} fontWeight={600} fill="#ffffff" textAnchor="middle" dominantBaseline="central">
                  !
                </text>
              </g>
            )}
            {date && (
              <text x={placed.dateBox.x} y={placed.dateBox.y + placed.dateBox.h - 0.8} fontSize={pt(DATE_PT)} fill={MUTED}>
                {date}
              </text>
            )}
            <CommentArea box={placed.commentBox} lines={placed.commentLines} pitch={m.commentLinePitch} comment={photo?.comment ?? ''} measurer={measurer} />
          </g>
        )
      })}
    </svg>
  )
})

function CommentArea({
  box,
  lines,
  pitch,
  comment,
  measurer,
}: {
  box: Box
  lines: number
  pitch: number
  comment: string
  measurer: TextMeasurer | null
}) {
  const ys = underlineYs(box, lines, pitch)
  if (comment.trim() === '') {
    return (
      <>
        {ys.map((y, i) => (
          <line key={i} x1={box.x} y1={y} x2={box.x + box.w} y2={y} stroke={RULE} strokeWidth={RULE_W} />
        ))}
      </>
    )
  }
  // Same rule as the PDF: never draw outside the box; without a measurer (font still loading) show raw lines.
  const fitted = measurer
    ? fitLinesOrTruncate(comment, box.w - 2 * COMMENT_INSET, lines, COMMENT_PT.max, COMMENT_PT.min, measurer)
    : { sizePt: COMMENT_PT.max, lines: comment.split('\n').slice(0, lines) }
  return (
    <>
      {fitted.lines.map((line, i) =>
        i < ys.length ? (
          <text key={i} x={box.x + COMMENT_INSET} y={ys[i] - 1} fontSize={pt(fitted.sizePt)} fill={INK}>
            {line}
          </text>
        ) : null,
      )}
    </>
  )
}
