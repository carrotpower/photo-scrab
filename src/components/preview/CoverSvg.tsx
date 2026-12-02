import { coverLayout } from '@/lib/cover/layout'
import { gutterSide, type Box, type LayoutMetrics } from '@/lib/layout'
import { PT_PER_MM, fitSingleLine, truncateToWidth, type TextMeasurer } from '@/lib/text/measure'
import { COVER_SUB_PT, COVER_TITLE_PT } from '@/lib/text/typography'

interface Props {
  title: string
  period: string
  line: string
  /** Thumbnail URL and aspect of the chosen cover photo, or null. */
  photo: { thumbUrl: string; aspect: number } | null
  metrics: LayoutMetrics
  measurer: TextMeasurer | null
  className?: string
}

const INK = '#222222'
const MUTED = '#777777'
const GUTTER_FILL = '#f1efe9'
const pt = (p: number) => p / PT_PER_MM

/** The front cover drawn in millimetres from the same layout the cover PDF uses. */
export function CoverSvg({ title, period, line, photo, metrics: m, measurer, className = 'paper' }: Props) {
  const c = coverLayout(m, photo?.aspect ?? null)
  const gutter = gutterSide(m, 0)
  return (
    <svg viewBox={`0 0 ${m.pageW} ${m.pageH}`} className={`${className} block h-auto w-full select-none`} role="img" aria-label="표지" style={{ fontFamily: 'Pretendard, sans-serif' }}>
      <rect x={0} y={0} width={m.pageW} height={m.pageH} fill="#ffffff" />
      {gutter && <rect x={gutter === 'left' ? 0 : m.pageW - m.spineMargin} y={0} width={m.spineMargin} height={m.pageH} fill={GUTTER_FILL} />}
      {photo && c.photo && <image href={photo.thumbUrl} x={c.photo.x} y={c.photo.y} width={c.photo.w} height={c.photo.h} preserveAspectRatio="xMidYMid meet" />}
      <CentredText box={c.title} text={title} maxPt={COVER_TITLE_PT.max} minPt={COVER_TITLE_PT.min} fill={INK} measurer={measurer} />
      <CentredText box={c.period} text={period} maxPt={COVER_SUB_PT} minPt={COVER_SUB_PT} fill={MUTED} measurer={measurer} />
      <CentredText box={c.line} text={line} maxPt={COVER_SUB_PT} minPt={COVER_SUB_PT} fill={INK} measurer={measurer} />
    </svg>
  )
}

function CentredText({ box, text, maxPt, minPt, fill, measurer }: { box: Box; text: string; maxPt: number; minPt: number; fill: string; measurer: TextMeasurer | null }) {
  const t = text.trim()
  if (t === '') return null
  const size = measurer ? (fitSingleLine(t, box.w, maxPt, minPt, measurer) ?? minPt) : maxPt
  const shown = measurer ? truncateToWidth(t, box.w, size, measurer) : t
  return (
    <text x={box.x + box.w / 2} y={box.y + box.h / 2} fontSize={pt(size)} fill={fill} textAnchor="middle" dominantBaseline="central">
      {shown}
    </text>
  )
}
