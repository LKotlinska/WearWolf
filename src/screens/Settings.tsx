import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ConfirmDialog, ErrorMessage, useToast } from '../components/ui'
import { promptInstall, useInstallState } from '../lib/install'
import { backupFileName, createBackup, getLastBackup, restoreBackup, setLastBackup } from '../lib/backup'
import { db } from '../lib/db'
import { useTheme, type ThemeChoice } from '../lib/stores'
import { BUILT_IN, CUSTOM_GROUPS, SECTIONS, type CustomGroup, type Section } from '../lib/tags'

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
  const [backupError, setBackupError] = useState<{ text: string; attempt: number } | null>(null)
  const failed = (text: string) => setBackupError((e) => ({ text, attempt: (e?.attempt ?? 0) + 1 }))
  const fileRef = useRef<HTMLInputElement>(null)
  const itemCount = useLiveQuery(() => db.items.count(), [])
  const [usage, setUsage] = useState<number | null>(null)

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage ?? null)).catch(() => {})
  }, [itemCount])

  const backup = async () => {
    setBusy('backup')
    setBackupError(null)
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
          await navigator.share({ files: [file], title: 'WearWolf backup' })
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
      failed(err instanceof Error ? `Backup failed: ${err.message}` : 'Backup failed. Try again.')
    } finally {
      setBusy(null)
    }
  }

  const restore = async (file: File) => {
    setBusy('restore')
    setBackupError(null)
    try {
      const { added, updated } = await restoreBackup(file)
      showToast(`Restored ${added + updated} ${added + updated === 1 ? 'item' : 'items'}`)
    } catch (err) {
      failed(err instanceof Error ? `Restore failed: ${err.message}` : 'Restore failed. Check that the file is a WearWolf backup.')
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

      <InstallSection />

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
        {backupError && <ErrorMessage key={backupError.attempt}>{backupError.text}</ErrorMessage>}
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
        <p className="hint">Add your own styles, fabrics and categories. They appear next to the built-in ones.</p>
        {CUSTOM_GROUPS.map((g) => (
          <CustomTagEditor key={g} group={g} />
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

function InstallSection() {
  const state = useInstallState()
  if (state === 'installed') return null
  return (
    <>
      <h2 className="section-title">Install app</h2>
      <section className="card" aria-label="Install app">
        {state === 'ready' && (
          <>
            <p className="hint">Add WearWolf to your home screen. It opens full screen, like any other app, and works offline.</p>
            <button type="button" className="btn primary block" onClick={() => void promptInstall()}>
              <Icon name="download" size={20} />
              Install WearWolf
            </button>
          </>
        )}
        {state === 'ios' && (
          <p className="hint">
            To add WearWolf to your home screen, tap Share in Safari, then Add to Home Screen.
          </p>
        )}
        {state === 'unavailable' && (
          <p className="hint">
            To add WearWolf to your home screen, open your browser’s menu and choose Install app or Add to Home screen.
          </p>
        )}
      </section>
    </>
  )
}

function CustomTagEditor({ group }: { group: CustomGroup }) {
  const tags = useLiveQuery(() => db.customTags.where('group').equals(group).sortBy('label'), [group])
  const [value, setValue] = useState('')
  // Custom categories go in a section.
  const [section, setSection] = useState<Section>('Clothing')
  const noun = group === 'Type' ? 'category' : group.toLowerCase()
  // Shown under the field until the next edit or tap.
  const [error, setError] = useState<string | null>(null)
  const inputId = `custom-${group}`
  const errorId = `${inputId}-error`

  const add = async () => {
    const label = value.trim()
    setError(null)
    if (!label) return
    const exists =
      BUILT_IN[group].some((b) => b.toLowerCase() === label.toLowerCase()) ||
      (tags ?? []).some((t) => t.label.toLowerCase() === label.toLowerCase())
    if (exists) {
      setError(`“${label}” is already a ${noun}.`)
      return
    }
    await db.customTags.add(group === 'Type' ? { group, label, section } : { group, label })
    setValue('')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label htmlFor={inputId} style={{ fontWeight: 600 }}>
        {group === 'Style' ? 'Styles' : group === 'Fabric' ? 'Fabrics' : 'Categories'}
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
                setError(null)
                const field = group === 'Style' ? 'styles' : group === 'Fabric' ? 'fabrics' : 'type'
                const used = await db.items
                  .filter((i) => (field === 'type' ? i.type === t.label : (i[field] as string[]).includes(t.label)))
                  .count()
                if (used) {
                  setError(`Can’t remove “${t.label}”: ${used} ${used === 1 ? 'item uses' : 'items use'} it. Remove it from them first.`)
                  return
                }
                await db.customTags.delete(t.id!)
              }}
            >
              {t.label}
              {group === 'Type' && <span className="hint">· {t.section ?? 'Clothing'}</span>}
              <Icon name="close" size={16} strokeWidth={2} />
            </button>
          ))}
        </div>
      )}
      {group === 'Type' && (
        <div className="segmented" role="group" aria-label="Section for a new category">
          {SECTIONS.map((s) => (
            <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)}>
              {s}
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
          placeholder={`New ${noun}`}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            setValue(e.target.value)
            setError(null)
          }}
        />
        <button type="submit" className="btn" disabled={!value.trim()}>
          Add
        </button>
      </form>
      {error && (
        <p id={errorId} className="field-error" role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}
    </div>
  )
}
