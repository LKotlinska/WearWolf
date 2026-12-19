import { useEffect, useState } from 'react'
import { cachedWeather, fetchLocalWeather, localWeatherEnabled, setLocalWeatherEnabled, type LocalWeather } from '../lib/weather'
import { Icon } from './Icon'

const APPLIED_KEY = 'fash:localWeatherApplied'

/**
 * Today's weather where you are, once turned on. Each new forecast is applied to the
 * settings once, so a weather picked by hand stays until the next forecast (an hour later).
 */
export function LocalWeatherRow({ onForecast }: { onForecast: (w: LocalWeather) => void }) {
  const [on, setOn] = useState(localWeatherEnabled)
  const [weather, setWeather] = useState<LocalWeather | null>(null)
  // Loading until the first forecast arrives, unless a fresh one is saved.
  const [loading, setLoading] = useState(() => on && !cachedWeather())
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!on) return
    let cancelled = false
    const use = (w: LocalWeather) => {
      if (cancelled) return
      setWeather(w)
      if (localStorage.getItem(APPLIED_KEY) !== String(w.at)) {
        localStorage.setItem(APPLIED_KEY, String(w.at))
        onForecast(w)
      }
    }
    const cached = cachedWeather()
    ;(cached ? Promise.resolve(cached) : fetchLocalWeather())
      .then(use)
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
    // Fetch only when turned on or retried, not when the callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, attempt])

  if (!on) {
    return (
      <button type="button" className="btn small local-weather-btn" onClick={() => {
        setLocalWeatherEnabled(true)
        setLoading(!cachedWeather())
        setOn(true)
      }}>
        <Icon name="location" size={18} />
        Use today's weather here
      </button>
    )
  }

  const text = loading
    ? 'Checking the weather…'
    : error
      ? error
      : weather
        ? `Today here: feels like ${weather.feels}°, ${weather.rainChance}% chance of rain`
        : ''
  return (
    <div className="local-weather" aria-live="polite">
      <Icon name="location" size={18} />
      <span className="hint">{text}</span>
      {error && (
        <button type="button" className="link-btn" onClick={() => {
          setError(null)
          setLoading(true)
          setAttempt((n) => n + 1)
        }}>
          Try again
        </button>
      )}
      <button type="button" className="link-btn" onClick={() => {
        setLocalWeatherEnabled(false)
        setOn(false)
        setWeather(null)
        setError(null)
      }}>
        Turn off
      </button>
    </div>
  )
}
