import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { BottomNav, EmptyState } from '../components/ui'
import { db, isTagged } from '../lib/db'

/** Placeholder for the outfit screens, which arrive in the next update. */
export function ComingSoon({ title }: { title: 'Create outfit' | 'Favourites' }) {
  const tagged = useLiveQuery(async () => (await db.items.toArray()).filter(isTagged).length, [])
  return (
    <>
      <main className="screen">
        <div className="top-bar">
          <h1>{title}</h1>
        </div>
        <EmptyState icon={title === 'Favourites' ? 'heart' : 'sparkle'} title="Outfits are coming next">
          <p>
            The outfit generator is the next part being built. In the meantime, add and tag your clothes so it has plenty to
            work with{tagged !== undefined ? `: ${tagged} ${tagged === 1 ? 'item is' : 'items are'} ready so far` : ''}.
          </p>
          <Link to="/" className="btn">
            Go to wardrobe
          </Link>
        </EmptyState>
      </main>
      <BottomNav />
    </>
  )
}
