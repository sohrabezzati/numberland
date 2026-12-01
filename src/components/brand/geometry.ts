/*
 * Gelim brand geometry — the single source for every rendering of the mark
 * (UI components, favicons, app icons, OG card). Plain data, no JSX, so the
 * asset generator can import it too.
 *
 * The mark is a "woven G": two strands on an integer grid. The warp (top bar +
 * left side) runs under the weft (bottom bar + right side + crossbar); the
 * 1-unit gap at the crossing is the weave. 45° chamfers echo flat-weave geometry.
 */

/**
 * Detailed mark on a 32-unit grid (use at ≥ 21px; scale ×16 for 512px art). Both strands overshoot
 * the crossing by 3u so it reads as a weave, not an underline. Bounds x 5–28, y 3–28: lifted 1u
 * for optical centre, nudged right to balance the G's heavy left side.
 */
export const MARK = {
  grid: 32,
  /** Warp, upper run: top bar → chamfer → left side, stopping 1u above the weft. */
  warp: '13,3 27,3 27,7 15,7 12,10 12,19 8,19 8,8',
  /** Warp, tail: re-emerges 1u below the weft and overshoots 3u — mirrors the weft's 3u overshoot. */
  warpTail: '8,25 12,25 12,28 8,28',
  /** Weft: enters 3u left of the warp, bottom bar → chamfer → right side → crossbar. */
  weft: '5,20 21,20 24,17 24,16 19,16 19,12 28,12 28,19 23,24 5,24',
} as const;

/** Micro mark on a 16-unit grid (16px favicons): one heavy, gap-free strand, pixel-snapped. */
export const MARK_MICRO = {
  grid: 16,
  g: '13,3 6,3 3,6 3,13 11,13 13,11 13,7 8,7 8,9 11,9 11,10 10,11 5,11 5,7 7,5 13,5',
} as const;

/** Tile colours — tokens.css --cyan, --sky-500, --sky-600 (same in both themes for the tile). */
export const TILE = { top: '#38bdf8', mid: '#0284c7', deep: '#0369a1' } as const;

/**
 * "Gelim" wordmark: Plus Jakarta Sans ExtraBold (the site's Latin face), outlined, tracked −18,
 * pair-kerned, with a chamfered square tittle on the i. Font units, baseline y = 0.
 */
export const WORDMARK = {
  d: 'M380 12Q300 12 231-17Q162-46 110-98Q58-150 29-220Q0-290 0-373Q0-456 28-526.5Q56-597 107-648.5Q158-700 226.5-728.5Q295-757 376-757Q457-757 521.5-730Q586-703 631-658Q676-613 695-558L558-492Q539-546 491.5-581.5Q444-617 376-617Q310-617 260-586Q210-555 182.5-500.5Q155-446 155-373Q155-300 184-245Q213-190 263.5-159Q314-128 380-128Q431-128 475.5-147.5Q520-167 547.5-204Q575-241 575-293L575-355L646-295L376-295L376-425L730-425L730-346Q730-255 700-187.5Q670-120 619.5-75.5Q569-31 506.5-9.5Q444 12 380 12M1046 12Q959 12 895-26.5Q831-65 796-130Q761-195 761-274Q761-356 797.5-420Q834-484 896-521Q958-558 1036-558Q1101-558 1151-537.5Q1201-517 1235.5-480Q1270-443 1288-394.5Q1306-346 1306-289Q1306-273 1304.5-257.5Q1303-242 1299-231L890-231L890-341L1214-341L1143-289Q1153-332 1142-365.5Q1131-399 1103.5-418.5Q1076-438 1036-438Q997-438 969-419Q941-400 927-363Q913-326 916-273Q912-227 927-192Q942-157 973-137.5Q1004-118 1048-118Q1088-118 1116.5-134Q1145-150 1161-178L1281-121Q1265-81 1230.5-51Q1196-21 1149-4.5Q1102 12 1046 12M1520 0L1370 0L1370-757L1520-757M1755 0L1605 0L1605-546L1755-546M1988 0L1838 0L1838-546L1978-546L1978-413L1963-435Q1975-498 2021-528Q2067-558 2131-558Q2199-558 2250.5-523.5Q2302-489 2315-431L2272-427Q2299-494 2349-526Q2399-558 2466-558Q2525-558 2570.5-532Q2616-506 2642-459.5Q2668-413 2668-351L2668 0L2518 0L2518-319Q2518-351 2506.5-374Q2495-397 2474-410Q2453-423 2423-423Q2394-423 2372.5-410Q2351-397 2339.5-374Q2328-351 2328-319L2328 0L2178 0L2178-319Q2178-351 2166.5-374Q2155-397 2134-410Q2113-423 2083-423Q2054-423 2032.5-410Q2011-397 1999.5-374Q1988-351 1988-319M1605 -700L1651 -746H1755V-596H1605Z',
  width: 2668,
  top: -757,
  bottom: 12,
} as const;
