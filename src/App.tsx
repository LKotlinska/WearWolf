import { createHashRouter, Navigate, RouterProvider } from 'react-router-dom'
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

// Hash routing works on any static host without server rewrites. A data router,
// so screens can block leaving with unsaved changes.
const router = createHashRouter([
  { path: '/', element: <Wardrobe /> },
  { path: '/add', element: <AddItems /> },
  { path: '/to-tag', element: <ToTag /> },
  { path: '/item/:id', element: <ItemDetail /> },
  { path: '/item/:id/edit', element: <EditItem /> },
  { path: '/settings', element: <Settings /> },
  { path: '/create', element: <CreateOutfit /> },
  { path: '/outfit', element: <OutfitResult /> },
  { path: '/outfit/:id', element: <SavedOutfitScreen /> },
  { path: '/favourites', element: <Favourites /> },
  { path: '/forgotten', element: <Forgotten /> },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  useApplyTheme()
  return <RouterProvider router={router} />
}
