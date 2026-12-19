import { useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CropDialog } from '../components/CropDialog'
import { Icon } from '../components/Icon'
import { ItemImage, ChipGroup, ConfirmDialog, KindChips, Switch } from '../components/ui'
import { db, displayName, missingTags, type Item } from '../lib/db'
import { isFullCrop, processPhoto, type CropRect } from '../lib/images'
import { useTagOptions } from '../lib/stores'
import { COLOUR_NAMES, FINISHES, OCCASIONS, PATTERNS, subtypesOf, WARMTH } from '../lib/tags'

/** Whether the draft differs from the item as loaded. Photos compare by identity: a crop makes new ones. */
function changed(a: Item, b: Item): boolean {
  const { photo: pa, thumb: ta, original: oa, subtype: sa = '', ...restA } = a
  const { photo: pb, thumb: tb, original: ob, subtype: sb = '', ...restB } = b
  return pa !== pb || ta !== tb || oa !== ob || sa !== sb || JSON.stringify(restA) !== JSON.stringify(restB)
}

/** Keyed by id, so moving to the next item starts from a fresh draft. */
export function EditItem() {
  const { id = '' } = useParams()
  return <EditItemForm key={id} id={id} />
}

function EditItemForm({ id }: { id: string }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queue = (params.get('queue') ?? '').split(',').filter(Boolean)
  const pos = queue.indexOf(id)
  const nextId = pos >= 0 ? queue[pos + 1] : undefined

  const [draft, setDraft] = useState<Item | null>(null)
  // The item as loaded, to tell whether anything changed.
  const [initial, setInitial] = useState<Item | null>(null)
  const [missing, setMissing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // A blob URL of the uncropped photo while the crop view is open.
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [cropping, setCropping] = useState(false)
  const types = useTagOptions('Type')
  const styles = useTagOptions('Style')
  const fabrics = useTagOptions('Fabric')

  useEffect(() => {
    let live = true
    db.items.get(id).then((item) => {
      if (!live) return
      if (item) {
        setDraft(item)
        setInitial(item)
      } else setMissing(true)
    })
    return () => {
      live = false
    }
  }, [id])

  const dirty = !!draft && !!initial && changed(initial, draft)
  // Set just before leaving on purpose (save, delete), so that navigation isn't blocked.
  const leaving = useRef(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname)
  const leave = (go: () => void) => {
    leaving.current = true
    go()
  }

  // Closing or reloading the tab with unsaved changes asks the browser's own question.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (missing) {
    return (
      <main className="screen no-nav">
        <p className="hint">This item no longer exists.</p>
        <Link to="/" className="btn">
          Back to wardrobe
        </Link>
      </main>
    )
  }
  if (!draft) return null

  const set = <K extends keyof Item>(key: K, value: Item[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))
  const needs = missingTags(draft)

  const save = async () => {
    await db.items.put({ ...draft, updatedAt: Date.now() })
  }
  const openCrop = () => setCropSrc(URL.createObjectURL(draft.original ?? draft.photo))
  const closeCrop = () => {
    if (cropSrc) URL.revokeObjectURL(cropSrc)
    setCropSrc(null)
  }
  // Crop from the original, so cropping again never loses more of the photo.
  const applyCrop = async (rect: CropRect) => {
    closeCrop()
    const source = draft.original ?? draft.photo
    const full = isFullCrop(rect)
    if (full && !draft.original) return
    setCropping(true)
    try {
      const p = await processPhoto(source, full ? undefined : rect)
      const sameColours = (a: string[], b: string[]) => a.length === b.length && a.every((c, i) => c === b[i])
      const coloursUntouched = sameColours(draft.colours, draft.detectedColours.slice(0, 3))
      setDraft((d) =>
        d && {
          ...d,
          photo: p.photo,
          thumb: p.thumb,
          original: full ? undefined : source,
          crop: full ? undefined : rect,
          detectedColours: p.colours,
          // Colours picked by hand stay; detected ones follow the new crop.
          colours: coloursUntouched ? p.colours.slice(0, 3) : d.colours,
        },
      )
    } finally {
      setCropping(false)
    }
  }
  const queueSuffix = queue.length ? `?queue=${queue.join(',')}` : ''

  return (
    <>
      <main className="screen no-nav form-screen">
        <div className="top-bar">
          <button type="button" className="icon-btn" aria-label="Back" onClick={() => navigate(-1)}>
            <Icon name="back" />
          </button>
          <h1>Edit item</h1>
          {pos >= 0 && queue.length > 1 && (
            <span className="hint">
              {pos + 1} of {queue.length}
            </span>
          )}
        </div>

        <div className="row edit-head">
          <div className="hero-photo">
            <ItemImage id={draft.id} kind="photo" blob={draft.photo} alt="" />
            <button type="button" className="btn small crop-btn" disabled={cropping} onClick={openCrop}>
              <Icon name="crop" size={18} />
              {cropping ? 'Cropping…' : 'Crop'}
            </button>
          </div>
          <label className="field-label" style={{ flex: 1, minWidth: 0 }}>
            Name
            <input
              className="text-input"
              value={draft.name}
              placeholder={displayName({ ...draft, name: '' })}
              onChange={(e) => set('name', e.target.value)}
            />
            <span className="hint" style={{ fontWeight: 400 }}>
              Optional. Leave empty to use colour and type.
            </span>
          </label>
        </div>

        <ChipGroup
          legend="Colours"
          options={COLOUR_NAMES}
          selected={draft.colours}
          ordered
          max={3}
          swatches
          onChange={(v) => set('colours', v)}
        />
        <ChipGroup
          legend="Type"
          options={types}
          selected={draft.type ? [draft.type] : []}
          single
          onChange={(v) => {
            const type = v[0] ?? ''
            // A kind belongs to its type: keep it only if the new type has it too.
            setDraft((d) => d && { ...d, type, subtype: subtypesOf(type).includes(d.subtype ?? '') ? d.subtype : '' })
          }}
        />
        <KindChips type={draft.type} subtype={draft.subtype} onChange={(v) => set('subtype', v)} />
        <ChipGroup legend="Style" options={styles} selected={draft.styles} onChange={(v) => set('styles', v)} />
        <ChipGroup legend="Warmth" note="when you'd wear it" options={WARMTH} selected={draft.warmth} onChange={(v) => set('warmth', v)} />

        <details className="more card">
          <summary>
            More details
            <span className="spacer" />
            <Icon name="chevronDown" size={20} />
          </summary>
          <div className="details-body">
            <ChipGroup legend="Occasion" note="everyday if empty" options={OCCASIONS} selected={draft.occasions} onChange={(v) => set('occasions', v)} />
            <ChipGroup legend="Fabric" options={fabrics} selected={draft.fabrics} onChange={(v) => set('fabrics', v)} />
            <ChipGroup
              legend="Pattern"
              options={PATTERNS}
              selected={[draft.pattern || 'Plain']}
              single
              onChange={(v) => set('pattern', v[0] ?? 'Plain')}
            />
            <ChipGroup legend="Finish" options={FINISHES} selected={draft.finishes} onChange={(v) => set('finishes', v)} />
            <div>
              <Switch
                label="Uncomfortable"
                hint="Skipped when you ask for comfy outfits"
                checked={draft.uncomfortable}
                onChange={(v) => set('uncomfortable', v)}
              />
              <Switch label="Rain-friendly" hint="Mainly for shoes and outerwear" checked={draft.rainFriendly} onChange={(v) => set('rainFriendly', v)} />
            </div>
          </div>
        </details>

      </main>

      <div className="action-bar">
        <div className="action-bar-inner">
          {needs.length > 0 && (
            <p className="hint" style={{ textAlign: 'center' }}>
              Still needs {needs.join(', ')} before it appears in outfits
            </p>
          )}
          <div className="row">
            <button type="button" className="btn square danger" aria-label="Delete item" onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={20} />
            </button>
            <button
              type="button"
              className={nextId ? 'btn' : 'btn primary'}
              onClick={async () => {
                await save()
                // Back to wherever editing started: the item, To tag or Add items.
                leave(() => navigate(-1))
              }}
            >
              Save
            </button>
            {nextId && (
              <button
                type="button"
                className="btn primary"
                onClick={async () => {
                  await save()
                  leave(() => navigate(`/item/${nextId}/edit${queueSuffix}`, { replace: true }))
                }}
              >
                Save and next
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this item?"
        body={`The ${displayName(draft).toLowerCase()} is removed from your wardrobe. This can’t be undone unless you restore a backup.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await db.items.delete(id)
          setConfirmDelete(false)
          leave(() => {
            if (nextId) navigate(`/item/${nextId}/edit${queueSuffix}`, { replace: true })
            else navigate('/', { replace: true })
          })
        }}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Discard changes?"
        body="Your changes to this item haven’t been saved."
        confirmLabel="Discard"
        danger
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
      {cropSrc && <CropDialog src={cropSrc} initial={draft.crop} onCancel={closeCrop} onDone={applyCrop} />}
    </>
  )
}
