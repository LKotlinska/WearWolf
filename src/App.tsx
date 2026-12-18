import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useApplyTheme } from './lib/stores'
import { AddItems } from './screens/AddItems'
import { ComingSoon } from './screens/ComingSoon'
import { EditItem } from './screens/EditItem'
import { ItemDetail } from './screens/ItemDetail'
import { Settings } from './screens/Settings'
import { ToTag } from './screens/ToTag'
import { Wardrobe } from './screens/Wardrobe'

export default function App() {
  useApplyTheme()
  return (
    // Hash routing works on any static host without server rewrites.
    <HashRouter>
      <Routes>
        <Route path="/" element={<Wardrobe />} />
        <Route path="/add" element={<AddItems />} />
        <Route path="/to-tag" element={<ToTag />} />
        <Route path="/item/:id" element={<ItemDetail />} />
        <Route path="/item/:id/edit" element={<EditItem />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/create" element={<ComingSoon title="Create outfit" />} />
        <Route path="/favourites" element={<ComingSoon title="Favourites" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
