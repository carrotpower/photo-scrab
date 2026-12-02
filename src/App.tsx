import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { AlbumListPage } from '@/components/albums/AlbumListPage'
import { EditorPage } from '@/components/editor/EditorPage'
import { HelpPage } from '@/components/help/HelpPage'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<AlbumListPage />} />
        <Route path="/album/:id" element={<EditorPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="bottom-center" />
    </HashRouter>
  )
}
