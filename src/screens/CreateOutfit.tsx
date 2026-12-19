import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { LocalWeatherRow } from '../components/LocalWeather'
import { PiecePicker } from '../components/PiecePicker'
import { BottomNav, ChipGroup, EmptyState, ItemImage, Switch } from '../components/ui'
import { db, displayName } from '../lib/db'
import { WEATHERS, type Weather } from '../lib/outfit'
import { createOutfit, useOutfitSettings } from '../lib/outfitState'
import { useTagOptions } from '../lib/stores'
import { OCCASIONS } from '../lib/tags'

const WEATHER_ICON: Record<Weather, IconName> = { Hot: 'sun', Warm: 'sunCloud', Mild: 'cloud', Cold: 'snow' }

export function CreateOutfit() {
  const [settings, set] = useOutfitSettings()
  const styles = useTagOptions('Style')
  const navigate = useNavigate()
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const count = useLiveQuery(() => db.items.count(), [])
  const start = useLiveQuery(() => (settings.startId ? db.items.get(settings.startId) : undefined), [settings.startId])

  const create = async () => {
    setBusy(true)
    setError(null)
    const message = await createOutfit(settings)
    setBusy(false)
    if (message) setError(message)
    else navigate('/outfit')
  }

  if (count === 0) {
    return (
      <>
        <main className="screen">
          <div className="top-bar">
            <div className="title-block">
              <h1>Create outfit</h1>
            </div>
          </div>
          <EmptyState icon="sparkle" title="Add some clothes first">
            Outfits are made from your own clothes. Add a few tops, bottoms and shoes, and tag them.
            <Link to="/add" className="btn primary">
              Add clothes
            </Link>
          </EmptyState>
        </main>
        <BottomNav />
      </>
    )
  }

  return (
    <>
      <main className="screen form-screen create-screen">
        <div className="top-bar">
          <div className="title-block">
            <h1>Create outfit</h1>
            <p className="subtitle">Pick what today needs. Everything is optional.</p>
          </div>
        </div>

        <fieldset className="chip-group">
          <legend>
            Weather <span className="legend-note">· any if none picked</span>
          </legend>
          <div className="weather-row">
            {WEATHERS.map((w) => (
              <button key={w} type="button" className="chip weather" aria-pressed={settings.weather === w} onClick={() => set({ weather: settings.weather === w ? null : w })}>
                <Icon name={WEATHER_ICON[w]} size={22} />
                {w}
              </button>
            ))}
          </div>
          <LocalWeatherRow onForecast={(w) => set({ weather: w.weather, rain: w.rain })} />
          <Switch label="Rain" hint="Prefer rain-friendly shoes and outerwear" checked={settings.rain} onChange={(rain) => set({ rain })} />
        </fieldset>

        <ChipGroup
          legend="Occasion"
          note="any if none picked"
          options={OCCASIONS}
          selected={settings.occasion ? [settings.occasion] : []}
          single
          onChange={(v) => set({ occasion: v[0] ?? null })}
        />

        <ChipGroup
          legend="Style"
          note="one statement piece in it"
          options={styles}
          selected={settings.style ? [settings.style] : []}
          single
          onChange={(v) => set({ style: v[0] ?? null })}
        />

        <Switch label="Comfy only" hint="Skip items marked uncomfortable" checked={settings.comfy} onChange={(comfy) => set({ comfy })} />

        <div className="chip-group">
          <span className="group-label">Start from a piece</span>
          {start ? (
            <div className="start-piece card">
              <div className="start-thumb">
                <ItemImage id={start.id} kind="thumb" blob={start.thumb} />
              </div>
              <div className="title-block">
                <strong>{displayName(start)}</strong>
                <p className="hint">The outfit is built around it</p>
              </div>
              <button type="button" className="icon-btn" aria-label="Remove starting piece" onClick={() => set({ startId: null })}>
                <Icon name="close" />
              </button>
            </div>
          ) : (
            <button type="button" className="btn block dashed" onClick={() => setPicking(true)}>
              <Icon name="plus" size={20} />
              Pick a piece
            </button>
          )}
        </div>

        {error && (
          <div className="banner" role="alert">
            {error}
          </div>
        )}
      </main>

      <div className="action-bar above-nav">
        <div className="action-bar-inner">
          <button type="button" className="btn primary block" disabled={busy} onClick={create}>
            <Icon name="sparkle" size={20} />
            Create outfit
          </button>
        </div>
      </div>
      <BottomNav />

      <PiecePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(item) => {
          set({ startId: item.id })
          setPicking(false)
        }}
      />
    </>
  )
}
