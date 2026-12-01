import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SizePresetToggle } from '@/components/common/SizePresetToggle'
import type { SizePreset } from '@/lib/model/types'

interface Props {
  title: string
  onTitleChange(title: string): void
  preset: SizePreset
  onPresetChange(p: SizePreset): void
  /** Action buttons / menu, filled in by later tasks. */
  actions?: ReactNode
}

export const TITLE_PLACEHOLDER = '제목을 입력하거나 비워 두고 손으로 쓰세요'

export function TopBar({ title, onTitleChange, preset, onPresetChange, actions }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] items-center gap-2 px-3 py-2 sm:gap-3 sm:px-5">
        <Button variant="ghost" size="icon" nativeButton={false} render={<Link to="/" />} aria-label="앨범 목록으로">
          <ArrowLeftIcon />
        </Button>
        <Input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={TITLE_PLACEHOLDER}
          maxLength={60}
          aria-label="앨범 제목"
          className="h-9 min-w-0 flex-1 border-transparent bg-transparent text-base font-semibold shadow-none hover:border-rule focus-visible:bg-paper"
        />
        <div className="hidden sm:block">
          <SizePresetToggle value={preset} onChange={onPresetChange} size="sm" />
        </div>
        {actions}
      </div>
    </header>
  )
}
