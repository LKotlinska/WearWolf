import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ConfirmDialog, useToast } from '../components/ui'
import { backupFileName, createBackup, getLastBackup, restoreBackup, setLastBackup } from '../lib/backup'
import { db } from '../lib/db'
import { useTheme, type ThemeChoice } from '../lib/stores'
import { BUILT_IN, CUSTOM_GROUPS, type CustomGroup } from '../lib/tags'

function formatDate(d: Date | null): string {
  if (!d) return 'Never'
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`
}

export function Settings() {
  const [theme, setTheme] = useTheme()
  const [lastBackup, setLast] = useState(getLastBackup())
  const [busy, setBusy] = useState<'backup' | 'restore' | null>(null)
  const [pendingRestore, setPendingRestore] = useState<File | null>(null)
  const [toast, showToast] = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const itemCount = useLiveQuery(() => db.items.count(), [])
  const [usage, setUsage] = useState<number | null>(null)

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage ?? null)).catch(() => {})
  }, [itemCount])

  const backup = async () => {
    setBusy('backup')
    try {
      const blob = await createBackup()
      const name = backupFileName()
      const file = new File([blob], name, { type: 'application/json' })
      const download = () => {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 10_000)
      }
      // On Android, sharing lets people save straight to Drive or Files.
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Wearwolf backup' })
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return
          // Sharing needs a recent tap; a big backup can take longer to prepare. Download instead.
          download()
        }
      } else {
        download()
      }
      setLastBackup()
      setLast(getLastBackup())
      showToast('Backup saved')
    } catch (err) {
      showToast(err instanceof Error ? `Backup failed: ${err.message}` : 'Backup failed')
    } finally {
      setBusy(null)
    }
  }

  const restore = async (file: File) => {
    setBusy('restore')
    try {
      const { added, updated } = await restoreBackup(file)
      showToast(`Restored ${added + updated} ${added + updated === 1 ? 'item' : 'items'}`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Restore failed')
    } finally {
      setBusy(null)
    }
  }

  const stale = !lastBackup || Date.now() - lastBackup.getTime() > 30 * 86_400_000

  return (
    <main className="screen no-nav">
      <div className="top-bar">
        <Link to="/" className="icon-btn" aria-label="Back to wardrobe">
          <Icon name="back" />
        </Link>
        <h1>Settings</h1>
      </div>

      <h2 className="section-title">Backup</h2>
      <section className="card" aria-label="Backup">
        <p className="hint">
          Your clothes are stored only on this phone. Clearing browser data or losing the phone deletes them, so back up now
          and then.
        </p>
        <div className="row">
          <span style={{ flex: 1 }}>Last backup</span>
          <strong>{formatDate(lastBackup)}</strong>
        </div>
        {stale && (itemCount ?? 0) > 0 && <div className="banner warn">It’s been a while. Back up now to keep your wardrobe safe.</div>}
        <button type="button" className="btn primary block" disabled={busy !== null || !itemCount} onClick={backup}>
          <Icon name="download" size={20} />
          {busy === 'backup' ? 'Preparing backup…' : 'Back up now'}
        </button>
        <button type="button" className="btn block" disabled={busy !== null} onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={20} />
          {busy === 'restore' ? 'Restoring…' : 'Restore from file'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) setPendingRestore(f)
          }}
        />
      </section>

      <h2 className="section-title">My tags</h2>
      <section className="card" aria-label="My tags">
        <p className="hint">Add your own styles, fabrics and types. They appear next to the built-in ones.</p>
        {CUSTOM_GROUPS.map((g) => (
          <CustomTagEditor key={g} group={g} onMessage={showToast} />
        ))}
      </section>

      <h2 className="section-title">Appearance</h2>
      <section className="card" aria-label="Appearance">
        <div className="segmented" role="group" aria-label="Theme">
          {(
            [
              ['light', 'Light'],
              ['dark', 'Dark'],
              ['system', 'Follow phone'],
            ] as [ThemeChoice, string][]
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <h2 className="section-title">Storage</h2>
      <section className="card" aria-label="Storage">
        <div className="row">
          <span style={{ flex: 1 }}>
            {itemCount ?? 0} {itemCount === 1 ? 'item' : 'items'}
          </span>
          {usage !== null && <span className="hint">{formatBytes(usage)} used</span>}
        </div>
      </section>

      <ConfirmDialog
        open={pendingRestore !== null}
        title="Restore this backup?"
        body="Clothes from the backup are added. Items already on this phone stay, and any that are also in the backup are replaced by the backup’s version."
        confirmLabel="Restore"
        onCancel={() => setPendingRestore(null)}
        onConfirm={() => {
          const f = pendingRestore
          setPendingRestore(null)
          if (f) void restore(f)
        }}
      />
      {toast}
    </main>
  )
}

function CustomTagEditor({ group, onMessage }: { group: CustomGroup; onMessage: (m: string) => void }) {
  const tags = useLiveQuery(() => db.customTags.where('group').equals(group).sortBy('label'), [group])
  const [value, setValue] = useState('')
  const inputId = `custom-${group}`

  const add = async () => {
    const label = value.trim()
    if (!label) return
    const exists =
      BUILT_IN[group].some((b) => b.toLowerCase() === label.toLowerCase()) ||
      (tags ?? []).some((t) => t.label.toLowerCase() === label.toLowerCase())
    if (exists) {
      onMessage(`“${label}” is already a ${group.toLowerCase()}`)
      return
    }
    await db.customTags.add({ group, label })
    setValue('')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label htmlFor={inputId} style={{ fontWeight: 600 }}>
        {group === 'Style' ? 'Styles' : group === 'Fabric' ? 'Fabrics' : 'Types'}
      </label>
      {tags && tags.length > 0 && (
        <div className="chips">
          {tags.map((t) => (
            <button
              key={t.id}
              type="button"
              className="active-filter"
              aria-label={`Remove ${t.label}`}
              onClick={async () => {
                const field = group === 'Style' ? 'styles' : group === 'Fabric' ? 'fabrics' : 'type'
                const used = await db.items
                  .filter((i) => (field === 'type' ? i.type === t.label : (i[field] as string[]).includes(t.label)))
                  .count()
                if (used) {
                  onMessage(`${used} ${used === 1 ? 'item uses' : 'items use'} “${t.label}”. Remove it from them first.`)
                  return
                }
                await db.customTags.delete(t.id!)
              }}
            >
              {t.label}
              <Icon name="close" size={16} strokeWidth={2} />
            </button>
          ))}
        </div>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          void add()
        }}
      >
        <input
          id={inputId}
          className="text-input"
          placeholder={`New ${group.toLowerCase()}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="btn" disabled={!value.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}
