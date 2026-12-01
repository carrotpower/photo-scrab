import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { SizePreset } from '@/lib/model/types'

interface Props {
  value: SizePreset
  onChange(value: SizePreset): void
  size?: 'default' | 'sm'
}

export const PRESET_LABELS: Record<SizePreset, string> = { small: '작게', normal: '보통', large: '크게', xlarge: '아주 크게' }
const ORDER: SizePreset[] = ['small', 'normal', 'large', 'xlarge']

/** 작게 / 보통 / 크게 / 아주 크게 — the one layout knob the user turns. */
export function SizePresetToggle({ value, onChange, size = 'default' }: Props) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0] as SizePreset | undefined
        if (picked) onChange(picked)
      }}
      variant="outline"
      size={size}
      spacing={0}
      aria-label="사진 크기"
      className="rounded-lg bg-background"
    >
      {ORDER.map((p) => (
        <ToggleGroupItem key={p} value={p} aria-label={PRESET_LABELS[p]} className="min-w-14 data-pressed:bg-accent data-pressed:text-accent-foreground">
          {PRESET_LABELS[p]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
