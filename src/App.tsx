import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useApplyTheme } from './lib/stores'
import { AddItems } from './screens/AddItems'
import { CreateOutfit } from './screens/CreateOutfit'
import { EditItem } from './screens/EditItem'
import { Favourites } from './screens/Favourites'
import { Forgotten } from './screens/Forgotten'
import { ItemDetail } from './screens/ItemDetail'
import { OutfitResult } from './screens/OutfitResult'
import { SavedOutfitScreen } from './screens/SavedOutfit'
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
        <Route path="/create" element={<CreateOutfit />} />
        <Route path="/outfit" element={<OutfitResult />} />
        <Route path="/outfit/:id" element={<SavedOutfitScreen />} />
        <Route path="/favourites" element={<Favourites />} />
        <Route path="/forgotten" element={<Forgotten />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
