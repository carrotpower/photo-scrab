import { Link, useParams } from 'react-router-dom'
import { ArrowLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Placeholder until Task 11 fills in the editor. */
export function EditorPage() {
  const { id } = useParams()
  return (
    <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-8">
      <Button variant="ghost" nativeButton={false} render={<Link to="/" />}>
        <ArrowLeftIcon data-icon="inline-start" /> 앨범 목록
      </Button>
      <p className="mt-6 text-sm text-muted-foreground">편집 화면은 다음 단계에서 열려요. (앨범 {id})</p>
    </main>
  )
}
