/** Dashboard is either following live data or a playback cursor. */
export type TimelineMode = 'LIVE' | 'PLAYBACK'

/** Playback speed multiplier. */
export type PlaybackSpeed = 1 | 2 | 5

export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [1, 2, 5]

export interface TimelineRange {
  minMs: number
  maxMs: number
  minISO: string
  maxISO: string
}
