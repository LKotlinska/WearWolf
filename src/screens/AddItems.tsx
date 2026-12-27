import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ItemImage, useToast } from '../components/ui'
import { db, isTagged } from '../lib/db'
import { addFiles, clearImport, removeEntry, removeFailed, retryFailed, setImportSelection, useImport } from '../lib/stores'
import { TagTogetherSheet } from './TagTogetherSheet'

export function AddItems() {
  const [{ entries, selected }] = useImport()
  const navigate = useNavigate()
  const galleryRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toast, showToast] = useToast()

  const doneIds = entries.flatMap((e) => (e.status === 'done' && e.itemId ? [e.itemId] : []))
  const loaded = useLiveQuery(async () => {
    const items = await db.items.bulkGet(doneIds)
    return {
      thumbs: new Map(items.flatMap((i) => (i ? [[i.id, i.thumb] as const] : []))),
      tagged: new Set(items.flatMap((i) => (i && isTagged(i) ? [i.id] : []))),
    }
  }, [doneIds.join()])
  const thumbs = loaded?.thumbs
  const tagged = loaded?.tagged ?? new Set<string>()

  const finished = entries.filter((e) => e.status === 'done' || e.status === 'failed').length
  const failed = entries.filter((e) => e.status === 'failed').length
  const working = finished < entries.length
  const selectedIds = selected.filter((id) => doneIds.includes(id))
  const untaggedIds = doneIds.filter((id) => !tagged.has(id))
  const taggedCount = doneIds.length - untaggedIds.length
  const allTagged = !working && doneIds.length > 0 && untaggedIds.length === 0

  const onFiles = (list: FileList | null) => {
    if (list && list.length) addFiles(list)
  }
  const toggle = (id: string) =>
    setImportSelection(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  const leave = () => {
    clearImport()
    navigate('/')
  }

  return (
    <>
      <main className="screen no-nav">
        <div className="top-bar">
          <button type="button" className="icon-btn" aria-label="Close" onClick={leave}>
            <Icon name="close" />
          </button>
          <h1>Add items</h1>
          <button type="button" className="btn" onClick={() => cameraRef.current?.click()}>
            <Icon name="camera" size={20} />
            Camera
          </button>
        </div>

        <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />

        {entries.length === 0 ? (
          <div className="card">
            <p className="hint">One item per photo works best: lay it flat or hang it against a plain background, in daylight.</p>
            <button type="button" className="btn primary block" onClick={() => galleryRef.current?.click()}>
              <Icon name="images" size={20} />
              Choose photos from gallery
            </button>
            <button type="button" className="btn block" onClick={() => cameraRef.current?.click()}>
              <Icon name="camera" size={20} />
              Take a photo
            </button>
          </div>
        ) : (
          <>
            <div className="card" aria-live="polite">
              <div className="row">
                <strong style={{ flex: 1 }}>
                  {working ? 'Processing photos' : allTagged ? 'All items tagged' : 'Tagging'}
                </strong>
                <span className="hint">
                  {working ? `${finished} of ${entries.length}` : `${taggedCount} of ${doneIds.length} tagged`}
                </span>
              </div>
              {working ? (
                <div className="progress wide" role="progressbar" aria-label="Photos processed" aria-valuemin={0} aria-valuemax={entries.length} aria-valuenow={finished}>
                  <span style={{ width: `${(finished / entries.length) * 100}%` }} />
                </div>
              ) : (
                <div className="progress wide" role="progressbar" aria-label="Items tagged" aria-valuemin={0} aria-valuemax={doneIds.length} aria-valuenow={taggedCount}>
                  <span style={{ width: `${doneIds.length ? (taggedCount / doneIds.length) * 100 : 0}%` }} />
                </div>
              )}
              <p className="hint">
                {working
                  ? 'You can start tagging the finished ones while the rest load.'
                  : allTagged
                    ? 'Everything has a category, colour and style. Tap Done to see your wardrobe.'
                    : 'Select items that share tags and tag them together.'}
                {failed > 0 && ` ${failed} ${failed === 1 ? 'photo' : 'photos'} could not be read.`}
              </p>
              {failed > 0 && (
                <div className="row">
                  <button type="button" className="btn small" onClick={retryFailed}>
                    Try again
                  </button>
                  <button type="button" className="btn small" onClick={removeFailed}>
                    Remove failed
                  </button>
                </div>
              )}
            </div>

            <div className="row">
              <h2 className="section-title" style={{ flex: 1, margin: 0 }}>
                Select to tag together
              </h2>
              {untaggedIds.length > 0 && (
                <button type="button" className="btn danger-text" style={{ color: 'var(--sel)' }} onClick={() => setImportSelection(untaggedIds)}>
                  Select untagged
                </button>
              )}
            </div>

            <div className="grid">
              {entries.map((e) => {
                if (e.status === 'done' && e.itemId) {
                  const on = selected.includes(e.itemId)
                  return (
                    <button
                      key={e.key}
                      type="button"
                      className="tile selectable"
                      aria-pressed={on}
                      aria-label={`Photo ${e.name}${tagged.has(e.itemId) ? ', tagged' : ''}`}
                      onClick={() => toggle(e.itemId!)}
                    >
                      <ItemImage id={e.itemId} kind="thumb" blob={thumbs?.get(e.itemId)} />
                      {tagged.has(e.itemId) && (
                        <span className="badge tagged">
                          <Icon name="check" size={12} strokeWidth={3} />
                          Tagged
                        </span>
                      )}
                      <span className="check">{on && <Icon name="check" size={16} strokeWidth={2.5} />}</span>
                    </button>
                  )
                }
                if (e.status === 'failed') {
                  return (
                    <div key={e.key} className="tile pending failed">
                      <strong>Could not read</strong>
                      {e.error && <span>{e.error}</span>}
                      <button type="button" className="tile-remove" aria-label={`Remove ${e.name}`} onClick={() => removeEntry(e.key)}>
                        <Icon name="close" size={18} />
                      </button>
                    </div>
                  )
                }
                return (
                  <div key={e.key} className="tile pending">
                    {e.status === 'processing' ? 'Processing' : e.status === 'reading' ? 'Reading' : 'Waiting'}
                    {e.status === 'processing' && (
                      <div className="progress">
                        <span style={{ width: '60%' }} />
                      </div>
                    )}
                  </div>
                )
              })}
              <button type="button" className="tile pending" onClick={() => galleryRef.current?.click()}>
                <Icon name="plus" />
                Add more
              </button>
            </div>
          </>
        )}
      </main>

      {entries.length > 0 && (
        <div className="action-bar">
          <div className="action-bar-inner">
            <p className="hint" style={{ textAlign: 'center' }}>
              {selectedIds.length
                ? `${selectedIds.length} selected · tag category, style and warmth once for all`
                : allTagged
                  ? 'All done. Your clothes are in the wardrobe.'
                  : 'Untagged items wait in “To tag” on the wardrobe screen'}
            </p>
            <div className="row">
              {allTagged && !selectedIds.length ? (
                <button type="button" className="btn primary" onClick={leave}>
                  <Icon name="check" size={20} />
                  Done
                </button>
              ) : (
                <>
                  <Link to="/" className="btn" onClick={() => clearImport()}>
                    Later
                  </Link>
                  <button type="button" className="btn primary" disabled={!selectedIds.length} onClick={() => setSheetOpen(true)}>
                    {selectedIds.length === 1 ? 'Tag 1 item' : `Tag ${selectedIds.length || ''} together`}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <TagTogetherSheet
        open={sheetOpen}
        ids={selectedIds}
        onClose={() => setSheetOpen(false)}
        onApplied={(n) => {
          setSheetOpen(false)
          setImportSelection([])
          showToast(`Tagged ${n} ${n === 1 ? 'item' : 'items'}`)
        }}
        onEditOneByOne={() => {
          setSheetOpen(false)
          navigate(`/item/${selectedIds[0]}/edit?queue=${selectedIds.join(',')}`)
        }}
      />
      {toast}
    </>
  )
}
