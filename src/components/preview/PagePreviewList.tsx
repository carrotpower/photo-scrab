import type { LayoutMetrics, Page } from '@/lib/layout'
import type { TextMeasurer } from '@/lib/text/measure'
import { PageSvg, type PreviewPhoto } from './PageSvg'

interface Props {
  pages: Page[]
  title: string
  photos: Record<string, PreviewPhoto>
  metrics: LayoutMetrics
  measurer: TextMeasurer | null
  selectedId?: string | null
  onPhotoClick?(id: string): void
  overflowIds?: ReadonlySet<string>
}

/** The sheets, stacked on the desk, each scaled to the available width. */
export function PagePreviewList({ pages, title, photos, metrics, measurer, selectedId, onPhotoClick, overflowIds }: Props) {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-8">
      {pages.map((page) => (
        <PageSvg
          key={page.index}
          page={page}
          pageCount={pages.length}
          title={title}
          photos={photos}
          metrics={metrics}
          measurer={measurer}
          selectedId={selectedId}
          onPhotoClick={onPhotoClick}
          overflowIds={overflowIds}
        />
      ))}
    </div>
  )
}
