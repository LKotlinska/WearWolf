import { beforeEach, describe, expect, it } from 'vitest'
import { cachedWeather, summarise, weatherFor } from './weather'

describe('weatherFor', () => {
  it.each([
    [30, 'Hot'],
    [24, 'Hot'],
    [20, 'Warm'],
    [12, 'Mild'],
    [9, 'Mild'],
    [3, 'Cold'],
    [-5, 'Cold'],
  ])('%i° feels %s', (t, w) => {
    expect(weatherFor(t)).toBe(w)
  })
})

describe('summarise', () => {
  const day = (temp: (h: number) => number, rain: (h: number) => number) => {
    const hours = Array.from({ length: 24 }, (_, h) => h)
    return {
      hourly: {
        time: hours.map((h) => `2026-12-19T${String(h).padStart(2, '0')}:00`),
        apparent_temperature: hours.map(temp),
        precipitation_probability: hours.map(rain),
      },
    }
  }

  it('uses daytime hours only', () => {
    // Freezing nights, 14° during the day.
    const w = summarise(day((h) => (h >= 8 && h <= 20 ? 14 : -10), () => 0), 1)!
    expect(w.feels).toBe(14)
    expect(w.weather).toBe('Mild')
    expect(w.rain).toBe(false)
  })

  it('turns rain on when rain is likely during the day', () => {
    expect(summarise(day(() => 10, (h) => (h === 15 ? 70 : 10)), 1)!.rain).toBe(true)
    expect(summarise(day(() => 10, (h) => (h === 3 ? 90 : 10)), 1)!.rain).toBe(false)
  })

  it('copes with missing values', () => {
    const f = day(() => 10, () => 0)
    f.hourly.apparent_temperature = f.hourly.apparent_temperature.map(() => null) as never
    expect(summarise(f, 1)).toBeNull()
  })
})

describe('cachedWeather', () => {
  // Tests run in Node, which has no localStorage.
  beforeEach(() => {
    const store = new Map<string, string>()
    globalThis.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    }
  })

  it('keeps a forecast for an hour on the same day', () => {
    const at = new Date(2026, 11, 19, 10, 0).getTime()
    localStorage.setItem('fash:localWeatherCache', JSON.stringify({ weather: 'Mild', rain: false, feels: 12, rainChance: 0, at }))
    expect(cachedWeather(at + 30 * 60_000)?.weather).toBe('Mild')
    expect(cachedWeather(at + 61 * 60_000)).toBeNull()
  })
})
