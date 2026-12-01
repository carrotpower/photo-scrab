import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Progress, ProgressIndicator, ProgressTrack } from '@/components/ui/progress'
import type { ImportProgress } from '@/lib/image/import'

interface Props {
  progress: ImportProgress | null
}

/** Modal progress while photos are decoded and shrunk. Shown only while `progress` is set. */
export function ImportProgressDialog({ progress }: Props) {
  const open = progress !== null
  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0
  return (
    <Dialog open={open}>
      <DialogContent showCloseButton={false} className="sm:max-w-xs">
        <DialogTitle>사진 가져오는 중</DialogTitle>
        <DialogDescription>
          {progress ? `${progress.done}/${progress.total}` : ''}
          {progress?.currentName ? ` · ${progress.currentName}` : ''}
        </DialogDescription>
        <Progress value={pct} aria-label="가져오기 진행률">
          <ProgressTrack>
            <ProgressIndicator />
          </ProgressTrack>
        </Progress>
      </DialogContent>
    </Dialog>
  )
}
