// How each region sits on the screen, and its island panels. Presentation
// only: nothing here changes what is asked. Keyed by map set, then scope.
// Worked out with Tyler on the sketch page (sketch/islands.html, sketch G,
// 2026-11-18); see docs/decisions.md, "Map fit and islands".
//
// views: a change to the region's plain view (its box from places.json).
//   fit    fit the main part of each asked country (not Alaska, not French
//          Guiana) into the screen with this padding, instead of the box
//   nudge  after fitting, zoom by k and move by dx, dy (fractions of the
//          width and height; minus = left, up)
// panels: small fixed maps of island areas, over open sea.
//   box       the area it shows; the panel takes its shape
//   at        which corner (CSS offsets in px); above: n sits on top of
//             panel n, 12 px up
//   width     [smallest px, % of the window, largest px]
//   enlarge   × PANEL_SETTINGS.enlargeMax for this panel's small islands;
//             enlargeById: × again for one country
//   beside    n sits to the right of panel n, 12 px apart (bottoms level)
//   inset     a place drawn only here, not where it is on the main map
//             (Alaska, Hawaii): always shown ([I] doesn't hide it), no
//             dashed area on the main map
// elsewhere: places the main map leaves out because an inset draws them.
// layerPanels: more panels for one layer's rounds, after the region's own.
//   capital: very close-up maps where two capitals sit a few km apart (Rome
//   and the Vatican, Kinshasa and Brazzaville, Jerusalem and Ramallah), so both dots can be told
//   apart (Tyler, 2026-11-21: "try it", it may not stay).

export const PANEL_SETTINGS = {
  enlargeTo: 6,    // px: a small island is enlarged towards this size...
  enlargeMax: 2,   // ... but never more than this many times
  bufferPx: 14,    // px: a click this close to an island in a panel counts
};

// Island countries: a little darker land in panels (lighter in dark mode).
export const ISLAND_COUNTRIES = new Set([
  'ATG', 'BHS', 'BRB', 'DMA', 'GRD', 'JAM', 'KNA', 'LCA', 'TTO', 'VCT',
  'CPV', 'STP', 'COM', 'MUS', 'SYC', 'MDV', 'BHR', 'SGP', 'MLT',
  'FJI', 'KIR', 'MHL', 'FSM', 'NRU', 'PLW', 'WSM', 'SLB', 'TON', 'TUV', 'VUT',
]);

const PAD = { top: 16, right: 16, bottom: 16, left: 16 };

// About 16 x 13 km around Rome and the Vatican; 27 x 28 km across the Congo.
const ROME = { box: [[12.36, 41.84], [12.56, 41.96]], at: { left: 16, bottom: 16 }, width: [150, 12, 200] };
// Jerusalem and Ramallah: 13 km apart, about 1 px on the Asia map.
const JERUSALEM = { box: [[35.0, 31.66], [35.42, 32.0]], at: { right: 16, bottom: 16 }, width: [150, 12, 200] };
const KINSHASA ={ box: [[15.17, -4.42], [15.42, -4.17]], at: { left: 16, bottom: 16 }, width: [150, 12, 200] };

// US states (2026-11-22, Tyler: inset panels, like a classic US map): the
// 48 states fill the screen; Alaska and Hawaii sit bottom-left, over
// Mexico and the Pacific. Sizes are placeholders.
const US_INSETS = [
  // Alaska, with the Aleutians as far as Adak (the last few, out across
  // the date line, would make Alaska itself much smaller).
  { box: [[-177.5, 51.1], [-129.8, 71.6]], at: { left: 16, bottom: 16 }, width: [220, 24, 400], inset: true },
  // Hawaii's main islands, Niihau to the Big Island.
  { box: [[-160.4, 18.8], [-154.7, 22.4]], at: { bottom: 16 }, beside: 0, width: [110, 9, 170], inset: true },
];

export const LAYOUT = {
  us: {
    elsewhere: ['US-AK', 'US-HI'],
    panels: { all: US_INSETS },
  },
  world: {
    views: {
      world: { fit: PAD },                                    // centred on its countries
      'north-america': { nudge: { k: 1.15, dx: -0.05, dy: -0.06 } },  // Panama stays; Canada may slip off the top
    },
    panels: {
      'north-america': [
        // Eastern Caribbean, Puerto Rico and east: taller than wide, over the Pacific.
        { box: [[-68.4, 9.1], [-58.3, 19.6]], at: { left: 16, bottom: 16 }, width: [300, 27, 470] },
      ],
      oceania: [
        // Palau and Micronesia: a long strip, bottom-left.
        { box: [[133.2, 4.5], [164, 10.2]], at: { left: 16, bottom: 16 }, width: [300, 30, 500], enlarge: 2.4 },
        // Marshall Islands, Nauru, Kiribati's Gilbert Islands, above the strip.
        { box: [[159.8, -3.6], [177.8, 15.2]], at: { left: 16 }, above: 0, width: [190, 15, 260], enlarge: 1.9 },
        // Vanuatu, Fiji, Tuvalu, Tonga, Samoa, bottom-right. Shortened
        // (Tyler, 2026-11-21: 26.35°S-1.55°S was too tall, 23.4°S-7.6°S a
        // little short): 24.4°S to 6°S keeps every country (Tonga to
        // 21.5°S, Tuvalu from 8.5°S) and leaves out Kiribati's Phoenix
        // Islands (Kiribati is asked on Tarawa, in the panel above the strip).
        { box: [[162.25, -24.4], [-167.25, -6]], at: { right: 16, bottom: 16 }, width: [300, 26.4, 456],
          enlarge: 1.4, enlargeById: { TUV: 2.2 } },
      ],
    },
    layerPanels: {
      capital: {
        europe: [ROME],
        africa: [KINSHASA],
        asia: [JERUSALEM],
        world: [ROME, { ...KINSHASA, at: { left: 16 }, above: 0 }, { ...JERUSALEM, at: { left: 16 }, above: 1 }],
      },
    },
  },
};

// The view to draw a scope with: its box, changed as above.
export function viewOf(set, scope, askedIds) {
  const change = LAYOUT[set.id]?.views?.[scope.id];
  if (!change) return scope;
  const view = { ...scope };
  const away = new Set(drawnElsewhere(set));
  if (change.fit) view.fit = { ids: askedIds.filter((id) => !away.has(id)), pad: change.fit };
  if (change.nudge) view.nudge = change.nudge;
  return view;
}

// Cities rounds have no island panels: no city is in one, and they'd cover the sea for nothing.
const NO_PANELS = new Set(['city']);

export function panelsOf(set, scopeId, layer = 'location') {
  if (NO_PANELS.has(layer)) return [];
  const own = LAYOUT[set.id]?.panels?.[scopeId] || [];
  const more = LAYOUT[set.id]?.layerPanels?.[layer]?.[scopeId] || [];
  // A layer's panel stacked "above" counts from the start of its own list.
  return [...own, ...more.map((d) => (d.above === undefined ? d : { ...d, above: d.above + own.length }))];
}

// Places only an inset panel draws (LAYOUT.<set>.elsewhere).
export function drawnElsewhere(set) {
  return LAYOUT[set.id]?.elsewhere || [];
}

// The shapes the main map draws: all but those drawn elsewhere. The main
// map still knows those places (their marks are kept and copied to the
// insets); it just has nothing to draw or click for them.
export function mainShapes(set) {
  const away = new Set(drawnElsewhere(set));
  if (!away.size) return set.shapes;
  return { ...set.shapes, features: set.shapes.features.filter((f) => !away.has(f.id)) };
}
