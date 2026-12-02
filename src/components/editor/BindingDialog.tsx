import { BookOpenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import type { Binding } from '@/lib/model/types'
import { useEditorStore } from '@/state/editorStore'

export const BINDING_LABELS: Record<Binding, string> = { none: '클리어파일', single: '제본 (단면 인쇄)', double: '제본 (양면 인쇄)' }

const OPTIONS: { value: Binding; hint: string }[] = [
  { value: 'none', hint: '사방 12mm 여백. 낱장을 클리어파일에 넣어요.' },
  { value: 'single', hint: '왼쪽에 20mm 제본 여백. 한 면씩 뽑아 묶어요.' },
  { value: 'double', hint: '홀수 쪽은 왼쪽, 짝수 쪽은 오른쪽에 20mm 제본 여백. 책처럼 묶어요.' },
]

export const DUPLEX_HINT = '인쇄소에는 "양면, 긴 쪽 넘김"이라고 말해 주세요.'

/** 인쇄 방식: clear file or bound, single- or double-sided. Picking one re-lays the album at once. */
export function BindingDialog({ open, onOpenChange }: { open: boolean; onOpenChange(open: boolean): void }) {
  const binding = useEditorStore((s) => s.album?.binding ?? 'none')
  const { setBinding } = useEditorStore.getState()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>인쇄 방식</DialogTitle>
          <DialogDescription>제본하면 묶이는 쪽에 여백이 생기고 사진 줄이 그에 맞춰 다시 짜여요. 미리보기에 연한 띠로 보여요.</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="인쇄 방식" className="grid gap-2">
          {OPTIONS.map((o) => {
            const checked = binding === o.value
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => setBinding(o.value)}
                className={
                  'grid gap-0.5 rounded-lg border px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ' +
                  (checked ? 'border-primary bg-accent text-accent-foreground' : 'border-rule hover:bg-muted')
                }
              >
                <span className="text-sm font-medium">{BINDING_LABELS[o.value]}</span>
                <span className="text-xs text-muted-foreground">{o.hint}</span>
              </button>
            )
          })}
        </div>
        {binding === 'double' && <p className="text-xs text-muted-foreground">{DUPLEX_HINT}</p>}
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>완료</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** The overflow-menu entry that opens the dialog (the dialog itself is mounted outside the menu so it survives the menu closing). */
export function BindingMenuItem({ onOpen }: { onOpen(): void }) {
  const binding = useEditorStore((s) => s.album?.binding ?? 'none')
  return (
    <DropdownMenuItem onClick={onOpen}>
      <BookOpenIcon /> 인쇄 방식 · {BINDING_LABELS[binding]}
    </DropdownMenuItem>
  )
}
