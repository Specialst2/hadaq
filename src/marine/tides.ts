import { createTidePredictor } from '@neaps/tide-predictor'
import { HOUR, kuwaitTime, type Hour, type TideEvent } from './model'
import harmonics from './eot20.json'

export interface TidePrediction {
  events: TideEvent[]
  levels: number[]
  hours: Map<string, Pick<Hour, 'tide' | 'tideDirection'>>
}

export interface TideProvider {
  name: string
  predict(area: string, date: string, days: number): TidePrediction | null
}

// DGFI-TUM EOT20, Hart-Davis et al. (2021), CC BY 4.0, doi:10.17882/79489.
// Each [amplitude in m, Greenwich phase lag in °] pair was extracted from the
// final ocean dataset by scripts/extract-eot20.py. No chart-datum offset.
export const astronomicalTides: TideProvider = {
  name: 'EOT20',
  predict(area, date, days) {
    if (!Object.hasOwn(harmonics, area)) return null
    const constants = harmonics[area as keyof typeof harmonics]
    const predictor = createTidePredictor(
      Object.entries(constants).map(([name, [amplitude, phase]]) => ({ name, amplitude, phase })),
    )
    const start = new Date(date + 'T00:00:00+03:00')
    const end = new Date(+start + days * 24 * HOUR)

    // Include adjacent turns before rounding so a turn near midnight appears
    // on the correct day. Never infer tide direction from total sea level.
    const turns = predictor.getExtremesPrediction({
      start: new Date(+start - 16 * HOUR),
      end: new Date(+end + 16 * HOUR),
    })
    const events: TideEvent[] = []
    for (const { time, high, level } of turns) {
      const rounded = new Date(Math.round(+time / 60_000) * 60_000)
      if (rounded >= start && rounded < end && Number.isFinite(level)) {
        events.push({ time: kuwaitTime(rounded), type: high ? 'high' : 'low', height: +level.toFixed(2) })
      }
    }
    const hours: TidePrediction['hours'] = new Map()
    const levels: number[] = []
    for (const { time, level } of predictor.getTimelinePrediction({ start, end, timeFidelity: 300 })) {
      if (time >= end) continue
      if (!Number.isFinite(level) || +time !== +start + levels.length * 300_000) return null
      levels.push(+level.toFixed(2))
      if (time.getUTCMinutes() !== 0) continue
      const next = turns.find((turn) => turn.time > time)
      hours.set(kuwaitTime(time), {
        tide: +level.toFixed(2),
        tideDirection: !next ? null : next.high ? 'rising' : 'falling',
      })
    }
    return levels.length === days * 288 ? { events, hours, levels } : null
  },
}
