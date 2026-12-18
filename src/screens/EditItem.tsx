import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ItemImage, ChipGroup, ConfirmDialog, Switch } from '../components/ui'
import { db, displayName, missingTags, type Item } from '../lib/db'
import { useTagOptions } from '../lib/stores'
import { COLOUR_NAMES, FINISHES, OCCASIONS, PATTERNS, WARMTH } from '../lib/tags'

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
  const [missing, setMissing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const types = useTagOptions('Type')
  const styles = useTagOptions('Style')
  const fabrics = useTagOptions('Fabric')

  useEffect(() => {
    let live = true
    db.items.get(id).then((item) => {
      if (!live) return
      if (item) setDraft(item)
      else setMissing(true)
    })
    return () => {
      live = false
    }
  }, [id])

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
  const queueSuffix = queue.length ? `?queue=${queue.join(',')}` : ''

  return (
    <>
      <main className="screen no-nav">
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

        <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
          <div className="edit-photo">
            <ItemImage id={draft.id} kind="thumb" blob={draft.thumb} />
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
          note={
            draft.detectedColours.length
              ? `detected ${draft.detectedColours.join(', ')} · main first, up to 3`
              : 'main first, up to 3'
          }
          options={COLOUR_NAMES}
          selected={draft.colours}
          ordered
          max={3}
          swatches
          onChange={(v) => set('colours', v)}
        />
        <ChipGroup legend="Type" options={types} selected={draft.type ? [draft.type] : []} single onChange={(v) => set('type', v[0] ?? '')} />
        <ChipGroup legend="Style" options={styles} selected={draft.styles} onChange={(v) => set('styles', v)} />
        <ChipGroup legend="Warmth" note="when you'd wear it" options={WARMTH} selected={draft.warmth} onChange={(v) => set('warmth', v)} />

        <details className="more card">
          <summary>
            More details
            <span className="note">Occasion, fabric, pattern, finish…</span>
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

        <button type="button" className="btn danger-text" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>
          <Icon name="trash" size={20} />
          Delete item
        </button>
      </main>

      <div className="action-bar">
        <div className="action-bar-inner">
          {needs.length > 0 && (
            <p className="hint" style={{ textAlign: 'center' }}>
              Still needs {needs.join(', ')} before it appears in outfits
            </p>
          )}
          <div className="row">
            <button
              type="button"
              className={nextId ? 'btn' : 'btn primary'}
              onClick={async () => {
                await save()
                // Back to wherever editing started: the item, To tag or Add items.
                navigate(-1)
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
                  navigate(`/item/${nextId}/edit${queueSuffix}`, { replace: true })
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
          if (nextId) navigate(`/item/${nextId}/edit${queueSuffix}`, { replace: true })
          else navigate('/', { replace: true })
        }}
      />
    </>
  )
}
