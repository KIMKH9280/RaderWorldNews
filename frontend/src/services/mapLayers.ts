import type { MapVizMode } from '@/types/map'

/** Source IDs. */
export const EVENTS_SOURCE = 'events'
export const EVENTS_CLUSTERS_SOURCE = 'events-clusters'

/** Source for cluster hover highlight (single point, set on mouseenter). */
export const CLUSTER_HOVER_SOURCE = 'events-clusters-hover'

/** Sources for selected-event relationship lines and moving pulse. */
export const RELATIONSHIP_LINES_SOURCE = 'relationship-lines'
export const RELATIONSHIP_PULSES_SOURCE = 'relationship-pulses'

/** Layer IDs for event visualization. */
export const LAYER_IDS = {
  points: 'events-circles',
  heatmap: 'events-heatmap',
  clusterGlow: 'events-clusters-glow',
  clusterCircle: 'events-clusters-fill',
  clusterCount: 'events-clusters-count',
  clusterUnclustered: 'events-clusters-unclustered',
  clusterHover: 'events-clusters-hover',
  relationshipLines: 'relationship-lines-layer',
  relationshipPulses: 'relationship-pulses-layer',
} as const

/** Which layers are visible in each mode. */
export function getLayerVisibility(mode: MapVizMode): Record<string, 'visible' | 'none'> {
  return {
    [LAYER_IDS.points]: mode === 'points' ? 'visible' : 'none',
    [LAYER_IDS.heatmap]: mode === 'heatmap' ? 'visible' : 'none',
    [LAYER_IDS.clusterGlow]: mode === 'clusters' ? 'visible' : 'none',
    [LAYER_IDS.clusterCircle]: mode === 'clusters' ? 'visible' : 'none',
    [LAYER_IDS.clusterCount]: mode === 'clusters' ? 'visible' : 'none',
    [LAYER_IDS.clusterUnclustered]: mode === 'clusters' ? 'visible' : 'none',
    [LAYER_IDS.clusterHover]: 'none',
    [LAYER_IDS.relationshipLines]: 'visible',
    [LAYER_IDS.relationshipPulses]: 'visible',
  }
}

/** Base stroke for selected-event relationship lines. Tactical mint, thin, low opacity. */
export function getRelationshipLineLayerConfig(): { type: 'line'; paint: Record<string, unknown> } {
  return {
    type: 'line',
    paint: {
      'line-color': 'rgba(0, 255, 156, 0.35)',
      'line-width': 1.2,
      'line-opacity': 0.5,
    },
  }
}

/** Moving pulse along relationship lines. Small bright head, soft glow. */
export function getRelationshipPulseLayerConfig(): { type: 'circle'; paint: Record<string, unknown> } {
  return {
    type: 'circle',
    paint: {
      'circle-radius': 4,
      'circle-color': 'rgba(200, 255, 235, 0.95)',
      'circle-blur': 0.35,
      'circle-opacity': 0.9,
    },
  }
}

/** Point mode: circle layer. Selected dot drawn by SelectedDotOverlay (SVG); here selected is invisible but clickable. */
export function getPointLayerConfig(): { type: 'circle'; paint: Record<string, unknown> } {
  return {
    type: 'circle',
    paint: {
      'circle-radius': [
        'case',
        ['get', 'isSelected'], 19,
        ['get', 'isNew'], 12,
        ['get', 'isImportant'], 10,
        ['get', 'isAged'], 5,
        7,
      ],
      'circle-color': [
        'case',
        ['get', 'isSelected'], '#ffffff',
        ['get', 'isNew'], '#00ffcc',
        ['get', 'isImportant'], '#00dd99',
        ['get', 'isAged'], '#005a48',
        '#00ff88',
      ],
      'circle-opacity': [
        'case',
        ['get', 'isSelected'], 0,
        ['get', 'isNew'], 0.98,
        ['get', 'isImportant'], 0.92,
        ['get', 'isAged'], 0.42,
        0.68,
      ],
      'circle-stroke-width': [
        'case',
        ['get', 'isSelected'], 5,
        ['get', 'isNew'], 3,
        ['get', 'isImportant'], 2.5,
        ['get', 'isAged'], 0.5,
        1,
      ],
      'circle-stroke-color': [
        'case',
        ['get', 'isSelected'], 'transparent',
        ['get', 'isNew'], '#00ffaa',
        ['get', 'isImportant'], '#00cc88',
        ['get', 'isAged'], 'rgba(0, 255, 156, 0.35)',
        '#00ff9c',
      ],
    },
  }
}

/** Heatmap layer config: dark tactical palette (green tint, low saturation). */
export function getHeatmapLayerConfig(): { type: 'heatmap'; paint: Record<string, unknown> } {
  return {
    type: 'heatmap',
    paint: {
      'heatmap-weight': 1,
      'heatmap-intensity': 0.6,
      'heatmap-radius': 20,
      'heatmap-opacity': 0.75,
      'heatmap-color': [
        'interpolate',
        ['linear'],
        ['heatmap-density'],
        0, 'rgba(0, 20, 15, 0)',
        0.2, 'rgba(0, 80, 60, 0.25)',
        0.4, 'rgba(0, 180, 140, 0.4)',
        0.6, 'rgba(0, 255, 200, 0.5)',
        0.8, 'rgba(0, 255, 220, 0.6)',
        1, 'rgba(0, 255, 230, 0.7)',
      ],
    },
  }
}

/** Radar-style palette for clusters: soft mint, tactical, dark-theme friendly. */
const CLUSTER_FILL = {
  small: 'rgba(0, 180, 140, 0.88)',
  medium: 'rgba(0, 200, 155, 0.9)',
  large: 'rgba(0, 220, 170, 0.92)',
}
const CLUSTER_STROKE = 'rgba(200, 255, 235, 0.85)'
const CLUSTER_GLOW_COLOR = 'rgba(0, 200, 160, 0.35)'

/**
 * Cluster glow layer: soft outer glow behind the main circle for depth and radar-HUD feel.
 * Renders first (below) the main cluster circle.
 */
export function getClusterGlowLayerConfig(): { type: 'circle'; filter: unknown[]; paint: Record<string, unknown> } {
  return {
    type: 'circle',
    filter: ['has', 'point_count'],
    paint: {
      'circle-radius': [
        'step',
        ['get', 'point_count'],
        44,
        10, 58,
        50, 78,
      ],
      'circle-color': CLUSTER_GLOW_COLOR,
      'circle-blur': 0.55,
      'circle-opacity': 1,
    },
  }
}

/**
 * Cluster circle layer: three tiers (small / medium / large). Premium radar-style fill and refined stroke.
 * Softer mint fill, thin mint-white outline, no flat bubble look.
 */
export function getClusterCircleLayerConfig(): { type: 'circle'; filter: unknown[]; paint: Record<string, unknown> } {
  return {
    type: 'circle',
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': [
        'step',
        ['get', 'point_count'],
        CLUSTER_FILL.small,
        10, CLUSTER_FILL.medium,
        50, CLUSTER_FILL.large,
      ],
      'circle-radius': [
        'step',
        ['get', 'point_count'],
        36,
        10, 50,
        50, 66,
      ],
      'circle-opacity': 1,
      'circle-stroke-width': [
        'step',
        ['get', 'point_count'],
        2.5,
        10, 3,
        50, 3.5,
      ],
      'circle-stroke-color': CLUSTER_STROKE,
    },
  }
}

/**
 * Cluster hover layer: ring shown under the cursor when hovering a cluster. Premium, crisp outline.
 * Source is CLUSTER_HOVER_SOURCE; data is set on mouseenter and cleared on mouseleave.
 */
export function getClusterHoverLayerConfig(): { type: 'circle'; paint: Record<string, unknown> } {
  return {
    type: 'circle',
    paint: {
      'circle-radius': 52,
      'circle-color': 'rgba(0, 0, 0, 0)',
      'circle-stroke-width': 2.5,
      'circle-stroke-color': 'rgba(220, 255, 240, 0.9)',
    },
  }
}

/**
 * Cluster count symbol layer: premium label, centered, readable. Harmonized with radar mint palette.
 * Uses the same font as the base map style (OpenFreeMap dark) so glyphs load correctly.
 */
export function getClusterCountLayerConfig(): { type: 'symbol'; filter: unknown[]; layout: Record<string, unknown>; paint: Record<string, unknown> } {
  return {
    type: 'symbol',
    filter: ['has', 'point_count'],
    layout: {
      'text-field': ['coalesce', ['get', 'point_count_abbreviated'], ['to-string', ['get', 'point_count']]],
      'text-size': [
        'step',
        ['get', 'point_count'],
        20,
        10, 24,
        50, 28,
      ],
      'text-font': ['Noto Sans Regular'],
      'text-anchor': 'center',
      'text-justify': 'center',
      'text-max-width': 10,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': 'rgba(255, 255, 255, 0.98)',
      'text-halo-color': 'rgba(0, 24, 20, 0.92)',
      'text-halo-width': 2.5,
    },
  }
}

/** Unclustered point layer in cluster mode. Selected dot drawn by SelectedDotOverlay; here selected is invisible but clickable. */
export function getClusterUnclusteredLayerConfig(): { type: 'circle'; filter: unknown[]; paint: Record<string, unknown> } {
  return {
    type: 'circle',
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-radius': [
        'case',
        ['get', 'isSelected'], 20,
        ['get', 'isNew'], 13,
        ['get', 'isImportant'], 11,
        ['get', 'isAged'], 6,
        9,
      ],
      'circle-color': [
        'case',
        ['get', 'isSelected'], '#ffffff',
        ['get', 'isNew'], '#00ffcc',
        ['get', 'isImportant'], '#00dd99',
        ['get', 'isAged'], '#005a48',
        '#00ff88',
      ],
      'circle-opacity': [
        'case',
        ['get', 'isSelected'], 0,
        ['get', 'isNew'], 0.98,
        ['get', 'isImportant'], 0.92,
        ['get', 'isAged'], 0.5,
        0.88,
      ],
      'circle-stroke-width': [
        'case',
        ['get', 'isSelected'], 5,
        ['get', 'isNew'], 3,
        ['get', 'isImportant'], 2.5,
        ['get', 'isAged'], 0.5,
        1,
      ],
      'circle-stroke-color': [
        'case',
        ['get', 'isSelected'], 'transparent',
        ['get', 'isNew'], '#00ffaa',
        ['get', 'isImportant'], '#00cc88',
        ['get', 'isAged'], 'rgba(0, 255, 156, 0.35)',
        '#00ff9c',
      ],
    },
  }
}
