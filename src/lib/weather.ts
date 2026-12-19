// Today's local weather from Open-Meteo (free, no account or key).
// Only a rounded location (about 10 km) leaves the phone.

import type { Weather } from './outfit'

export interface LocalWeather {
  weather: Weather
  rain: boolean
  /** Average "feels like" temperature in °C over the day (8:00–20:00). */
  feels: number
  /** Highest chance of rain during the day, in %. */
  rainChance: number
  /** When the forecast was fetched (ms). */
  at: number
}

/** Daytime "feels like" temperature to a weather setting. */
export function weatherFor(feels: number): Weather {
  if (feels >= 24) return 'Hot'
  if (feels >= 17) return 'Warm'
  if (feels >= 9) return 'Mild'
  return 'Cold'
}

interface Forecast {
  hourly: { time: string[]; apparent_temperature: (number | null)[]; precipitation_probability: (number | null)[] }
}

/** Summarise an hourly forecast for one day: daytime hours only, as people dress for them. */
export function summarise(forecast: Forecast, at: number): LocalWeather | null {
  const { time, apparent_temperature: temp, precipitation_probability: rain } = forecast.hourly
  const hours = time.map((t, i) => ({ hour: Number(t.slice(11, 13)), temp: temp[i], rain: rain[i] }))
  const day = hours.filter((h) => h.hour >= 8 && h.hour <= 20 && h.temp !== null)
  if (!day.length) return null
  const feels = day.reduce((s, h) => s + h.temp!, 0) / day.length
  const rainChance = Math.max(0, ...day.map((h) => h.rain ?? 0))
  return { weather: weatherFor(feels), rain: rainChance >= 50, feels: Math.round(feels), rainChance, at }
}

const ENABLED_KEY = 'fash:localWeather'
const CACHE_KEY = 'fash:localWeatherCache'
const FRESH_MS = 60 * 60 * 1000

export const localWeatherEnabled = () => localStorage.getItem(ENABLED_KEY) === 'on'
export function setLocalWeatherEnabled(on: boolean) {
  if (on) localStorage.setItem(ENABLED_KEY, 'on')
  else {
    localStorage.removeItem(ENABLED_KEY)
    localStorage.removeItem(CACHE_KEY)
  }
}

/** The last forecast, if it is from the last hour and the same day. */
export function cachedWeather(now = Date.now()): LocalWeather | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const w = JSON.parse(raw) as LocalWeather
    const sameDay = new Date(w.at).toDateString() === new Date(now).toDateString()
    return now - w.at < FRESH_MS && sameDay ? w : null
  } catch {
    return null
  }
}

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Location is not available on this device.'))
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, maximumAge: FRESH_MS, timeout: 15000 })
  })
}

/** Ask for the location (the browser asks permission the first time) and fetch today's forecast. */
export async function fetchLocalWeather(): Promise<LocalWeather> {
  let pos: GeolocationPosition
  try {
    pos = await position()
  } catch (e) {
    const denied = (e as GeolocationPositionError).code === 1
    throw new Error(denied ? 'Location is blocked. Allow it for this site in the browser settings.' : 'Could not find your location.')
  }
  const round = (n: number) => Math.round(n * 10) / 10
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${round(pos.coords.latitude)}&longitude=${round(pos.coords.longitude)}` +
    '&hourly=apparent_temperature,precipitation_probability&forecast_days=1&timezone=auto'
  let forecast: Forecast
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error()
    forecast = await res.json()
  } catch {
    throw new Error('Could not load the weather. Check the connection.')
  }
  const w = summarise(forecast, Date.now())
  if (!w) throw new Error('Could not read the forecast.')
  localStorage.setItem(CACHE_KEY, JSON.stringify(w))
  return w
}
