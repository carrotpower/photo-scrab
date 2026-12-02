import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripHorizontalIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatCaptured } from '@/lib/model/format'
import type { PhotoRecord } from '@/lib/model/types'

interface Props {
  photos: PhotoRecord[]
  thumbUrls: Record<string, string>
  selectedId: string | null
  orientation?: 'vertical' | 'horizontal'
  onSelect(id: string): void
  onReorder(fromIndex: number, toIndex: number): void
  /** Asks to take this photo out of the album (the ✕ on each print). */
  onRemove(id: string): void
  /** Photos whose comment no longer fits its box; marked in the strip. */
  overflowIds?: ReadonlySet<string>
}

export const NO_DATE = '날짜 없음'

/** The stack of prints beside the desk: drag to reorder, tap to edit, ✕ to take out. */
export function PhotoStrip({ photos, thumbUrls, selectedId, orientation = 'vertical', onSelect, onReorder, onRemove, overflowIds }: Props) {
  const vertical = orientation === 'vertical'
  // Desktop strip: the whole card drags after 6px. Phone strip: only the grip under each card
  // drags (it is touch-action: none), so a swipe on the pictures still scrolls the row and the
  // browser never turns a drag into a scroll halfway through.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: vertical ? 6 : 4 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = photos.map((p) => p.id)

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    onReorder(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={vertical ? verticalListSortingStrategy : horizontalListSortingStrategy}>
        <ol className={vertical ? 'flex flex-col gap-2' : 'flex flex-row gap-2'} aria-label="사진 순서">
          {photos.map((p, i) => (
            <StripItem
              key={p.id}
              photo={p}
              index={i}
              thumbUrl={thumbUrls[p.id]}
              selected={p.id === selectedId}
              overflow={overflowIds?.has(p.id) ?? false}
              vertical={vertical}
              onSelect={() => onSelect(p.id)}
              onRemove={() => onRemove(p.id)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  )
}

function StripItem({
  photo,
  index,
  thumbUrl,
  selected,
  overflow,
  vertical,
  onSelect,
  onRemove,
}: {
  photo: PhotoRecord
  index: number
  thumbUrl?: string
  selected: boolean
  overflow: boolean
  vertical: boolean
  onSelect(): void
  onRemove(): void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const date = formatCaptured(photo.capturedAt)
  // Desktop: the card itself is the drag handle. Phone: the grip below it is.
  const cardDrag = vertical ? { ...attributes, ...listeners } : {}
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={
        (vertical ? 'w-full touch-none ' : 'w-28 shrink-0 touch-pan-x ') +
        'relative select-none ' +
        (isDragging ? 'z-10 opacity-80' : '')
      }
    >
      <button
        type="button"
        onClick={onSelect}
        {...cardDrag}
        className={
          'paper block w-full overflow-hidden p-1.5 text-left outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50 ' +
          (selected ? 'ring-2 ring-primary' : '')
        }
        aria-label={`${index + 1}번 사진${date ? `, ${date}` : `, ${NO_DATE}`}`}
        aria-current={selected ? 'true' : undefined}
      >
        <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
          {thumbUrl && <img src={thumbUrl} alt="" className="h-full w-full object-contain" draggable={false} />}
          {overflow && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-warn-foreground px-1.5 text-[10px] leading-4 font-semibold text-white" title="코멘트가 칸을 넘쳐요">
              넘침
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center justify-between gap-1 text-[11px] leading-4 text-muted-foreground">
          <span className="tabular-nums">{index + 1}</span>
          {date ? <span className="truncate">{date}</span> : <Badge variant="secondary" className="bg-warn text-warn-foreground">{NO_DATE}</Badge>}
        </div>
      </button>
      {/* Sits outside the drag handle; stopping pointerdown keeps a tap here from starting a drag. */}
      <button
        type="button"
        onClick={onRemove}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm ring-1 ring-rule outline-none hover:bg-destructive hover:text-white focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={`${index + 1}번 사진 빼기`}
        title="앨범에서 빼기"
      >
        <XIcon className="size-3.5" />
      </button>
      {!vertical && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="mt-1 flex w-full touch-none items-center justify-center gap-1 rounded-md border border-rule bg-background py-1.5 text-[11px] leading-4 text-muted-foreground outline-none active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`${index + 1}번 사진 끌어서 순서 바꾸기`}
        >
          <GripHorizontalIcon className="size-3.5" /> 끌어서 이동
        </button>
      )}
    </li>
  )
}
