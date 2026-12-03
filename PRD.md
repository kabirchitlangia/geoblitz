Product Requirements Document (PRD): GeoBlitz Arcade

1. Executive Summary & Product Vision

GeoBlitz Arcade is a fast-paced, zero-asset frontend web geography game designed for geography enthusiasts and arcade gamers. It replaces the static, unforgiving "instant-death minefield" quiz format of traditional map quizzes with tactile cartographic rendering, a distance-based health pool, combo multipliers, active power-ups, and automatic per-session high-score tracking.

Core Engineering Constraints

100% Frontend Standalone: No backend servers, databases, or user authentication. Must run entirely in the browser (single-page web app via vanilla HTML/CSS/ES Modules or Vite + React/TypeScript).

Zero Heavy Image Assets: All map geometry is rendered dynamically via SVG using real-world TopoJSON data (world-atlas), CSS/SVG filters, and procedural Web Audio API sound synthesis.

Target Bundle Footprint: Under 1 MB total initial load (including TopoJSON country geometry).

2. Technical Architecture & Dependencies

Required Libraries (via ESM CDN or NPM)

d3-geo (v3+): Map projections (geoNaturalEarth1, geoMercator, geoOrthographic), path generation (geoPath), graticules (geoGraticule10), point-in-polygon hit testing (geoContains), geodesic distance (geoDistance), and great-circle miss arcs (geoInterpolate).

topojson-client (v3+): Converting compressed TopoJSON topology into GeoJSON country features (topojson.feature) and separating external coastlines from internal political borders (topojson.mesh).

world-atlas (countries-50m.json): High-detail 1:50m scale country boundaries so jagged coastlines (Norway, Greece, Croatia, Chile) and small islands render accurately without bloated file sizes.

CDN Endpoint: https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json

ID Normalization Rule (Critical)

world-atlas identifies countries using 3-digit ISO 3166-1 numeric codes, sometimes formatted with leading zeros (e.g., "040" for Austria, "438" for Liechtenstein) or as integers. The application must normalize all TopoJSON feature IDs using String(feature.id).padStart(3, '0') when joining against the internal country metadata dictionary.

3. UI/UX Design System: "Raised-Relief Tactile Atlas"

The interface must look and feel like an illuminated physical relief map and precision navigation instrument rather than flat black-and-white wireframe lines.

3.1 Full-Bleed Viewport Layout (100vw × 100vh)

overflow: hidden: The ocean canvas occupies 100% of the browser window edge-to-edge with zero scrollbars.

Frosted-Glass Floating HUD: All UI panels float over the ocean using translucent dark-slate containers (background: rgba(11, 22, 34, 0.78), backdrop-filter: blur(10px), border: 1px solid rgba(148, 197, 235, 0.22), border-radius: 12px).

Typography:

Primary UI & Prompts: Clean geometric sans-serif (Inter, system-ui, sans-serif).

Scores, Timers, Distance Penalties & Lat/Lon Coordinates: Tabular monospace (JetBrains Mono, Fira Code, monospace) with font-variant-numeric: tabular-nums so numbers never jitter as they tick.

3.2 Color Palette & Cartographic Materials

Visual Element

Color / SVG Specification

Purpose

Deep Ocean Background

Radial gradient from #16324A (center) to #091522 (edges)

Simulates bathymetric ocean depth and frames the landmass.

Atlas Paper Grain Overlay

Full-screen <rect> with <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3"> at 0.035 opacity (pointer-events: none)

Adds subtle matte cartographic paper texture with zero image files.

Graticule Grid Lines

d3.geoGraticule10() rendered in stroke: rgba(148, 197, 235, 0.12), stroke-width: 0.75px

Establishes authentic latitude/longitude globe curvature.

Unclaimed Landmass

Warm parchment-slate fill #243442 with SVG <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#040A10" flood-opacity="0.65">

Elevates continents above the ocean like a physical raised-relief map.

Coastal Rim Highlight

Exterior coastline mesh (topojson.mesh(topo, topo.objects.countries, (a, b) => a === b)) in #5B8FB9 (1.2px)

Crisp continental shoreline separation.

Internal Political Borders

Interior border mesh ((a, b) => a !== b) in rgba(255, 255, 255, 0.18) (0.8px); opacity dynamically controlled by Wave/Power-Up state

Allows seamless toggling between outlined and "No Outlines" modes.

Claimed Country Fills

Rotating palette of 5 muted National Geographic ink-wash tones at 78% opacity: Sage (#4E8D7C), Ochre (#C8963E), Terracotta (#C45B4D), Slate Blue (#4A7C9B), Olive (#7A8B53)

Makes completed regions look like a classic printed atlas rather than harsh neon blocks.

Miss Arc & Marker

#FF5A5F dashed geodesic curve (stroke-dasharray: 4 4) + pulsing origin ring

Visually teaches the player where they clicked versus where the target actually sits.

3.3 SVG Layer Hierarchy (Bottom to Top)

<defs>: Radial ocean gradient, drop-shadow filter, paper turbulence filter, Sniper Lens <clipPath>.

#layer-ocean: Full-viewport ocean <rect>.

#layer-graticules: Latitude/longitude grid paths.

#layer-land-base: Unified continent silhouette with drop-shadow filter.

#layer-countries: Individual interactive <path> polygons per country.

#layer-microstate-buffers: Invisible circular hit-target <circle> overlays (opacity: 0, pointer-events: all) centered on microstates to eliminate frustrating pixel-hunting.

#layer-borders: Internal political borders <path> (faded out in No-Outlines waves, illuminated by Border Pulse).

#layer-fx: Geodesic miss arcs, capital city pinpoint dots, floating +150 / -42 km score popups, and sonar pulse rings.

#layer-sniper-lens: Cloned magnified map group clipped to a circular reticle around the cursor when Sniper Zoom is active.

#layer-grain: Non-interactive paper texture overlay.

3.4 Live Navigation Reticle

As the user moves their mouse over the map, display a subtle bottom-left telemetry pill showing live inverted projection coordinates (projection.invert([mouseX, mouseY])), formatted as 47.16° N, 09.55° E (or --- when hovering off the globe in Orthographic mode).

4. Core Gameplay Mechanics & Mathematical Rules

4.1 Game State Machine

START_SCREEN: Shows translucent overlay over the live rendered map with:

Region Selector: Europe (Default, 44 playable states), World (175+ sovereign states), Asia, Americas, Africa.

Mode Toggle: Arcade Waves (Standard competitive mode with HP, timers, and waves) vs. Zen Atlas (Untimed practice with distance feedback).

Current Session High Score and All-Time Best badges.

Primary CTA button: START RUN [SPACE].

WAVE_TRANSITION: Brief 1.5-second banner announcing the incoming wave rules (e.g., WAVE 2: NO OUTLINES — BORDERS HIDDEN).

ACTIVE_PROMPT: Timer counts down; player clicks the map to locate the prompted target.

RESOLUTION_FEEDBACK:

On Hit: Country fills with an atlas ink-wash color, its capital pinpoint drops with a subtle label, floating points appear at the click coordinates, and the next prompt loads after a snappy 350ms delay.

On Miss: Draws a great-circle arc (d3.geoInterpolate) from the click coordinate to the nearest point on the target country's border, displays -{X} km floating text, deducts HP, and either advances to the next prompt (after 950ms so the player sees where the country was) or triggers GAME_OVER if HP reaches 0.

GAME_OVER: Displays run stats, compares against Session High Score (triggering a NEW SESSION RECORD! badge if beaten), updates sessionStorage and localStorage, and binds Space / Enter for instant replay.

4.2 Distance-Based Error HP System

Starting HP: 1,000 km (rendered as a segmented bar that shifts from emerald #38B2AC > 500 km, to amber #ECC94B 200–500 km, to crimson #F56565 < 200 km).

Hit Detection & Distance Formula:

Convert screen click (clientX, clientY) to geographic [lon, lat] via projection.invert().

Check if [lon, lat] is inside the target country's GeoJSON geometry (d3.geoContains(targetFeature, clickLonLat)) OR inside the target country's microstate hit-assist circle (distancePx <= microstateRadiusPx).

If Hit: errorKm = 0. Zero HP lost.

If Miss: Calculate true border distance by iterating over all exterior ring coordinates [vLon, vLat] of targetFeature (plus interpolated midpoints along long segments) and finding the minimum geodesic distance:


$$\text{distanceKm} = \min_{v \in \text{targetBorder}} \left( \text{d3.geoDistance}(\text{clickLonLat}, v) \times 6371 \right)$$

Single-Miss Cap: Cap the HP deduction for any single miss at 350 km (hpLoss = Math.min(350, Math.round(distanceKm))) so clicking across the map on a brain-freeze hurts significantly without causing an unfair one-hit KO from full health.

Timeout Penalty: If the shot clock hits 0.0s, deduct 200 km HP, briefly highlight the target country in amber (1.0s), reset combo to 1x, and advance.

4.3 Microstate Hitbox Padding

Any country with an area under 5,000 km² (e.g., Liechtenstein, Andorra, Monaco, San Marino, Vatican City, Malta, Luxembourg, Singapore, Bahrain, Comoros, Caribbean/Pacific island states) receives an invisible circular hit target centered on its capital/centroid with a minimum radius of 14px (scaled proportionally on zoom). Clicking within that 14px circle registers as a clean 0 km pinpoint hit.

4.4 Wave Progression Matrix

Each wave consists of 8 prompts (adjusting dynamically if a region pool is smaller). Clearing 8 prompts advances to the next wave and grants a +150 km wave-clear HP bonus.

Wave

Name

Internal Borders

Shot Clock

Prompt Format

Map Orientation

Wave 1

Cartographer's Warm-Up

Visible (20% opacity)

12.0s

Country Name (Major & medium countries prioritized)

Standard North-Up

Wave 2

No Outlines

Hidden (0% opacity)

10.0s

Country Name (All regional countries including microstates)

Standard North-Up

Wave 3

Geography Nerd Mode

Hidden (0% opacity)

10.0s

Nerd Clue (Capital city, bordering neighbors, or physical geography trivia)

Standard North-Up

Wave 4+

Tectonic Sudden Death

Hidden (0% opacity)

7.5s

Mix of Country Name & Nerd Clues

Map projection rotated by +90°, -90°, or 180° (breaks pure visual muscle memory)

4.5 Scoring & Combo Multipliers

Base Hit Score: 100 pts

Speed Bonus: Math.round(remainingSeconds * 10) (up to +120 pts)

Capital Bullseye Bonus: +50 pts if the player's click lands within 30 km (d3.geoDistance(clickLonLat, country.capitalCoords) * 6371 <= 30) of the country's real capital coordinates.

Combo Multiplier:

Starts at 1x.

Every 3 consecutive zero-error hits increases the multiplier by +1x (1x $\rightarrow$ 2x $\rightarrow$ 3x $\rightarrow$ 4x $\rightarrow$ 5x max).

Total points per hit: (Base + Speed + Bullseye) * Multiplier.

Any miss (errorKm > 0) or timeout immediately resets the multiplier to 1x and resets the power-up streak counter to 0.

5. Arcade Power-Ups

Players earn 1 Power-Up Charge every 5 consecutive hits (up to a maximum of 3 stored charges, or players can spend earned charges on any of the three tactical abilities via keyboard keys 1, 2, 3 or clicking the HUD buttons):

Key

Power-Up Name

Mechanic & Visual Behavior

[1]

Border Pulse

Triggers an expanding circular sonar ring from the center of the map and illuminates all internal country borders (stroke: #38BDF8, opacity: 0.85) for 2.5 seconds before fading smoothly back to 0.

[2]

Sniper Zoom

Activates a 3.5x circular magnifying lens (180px diameter) tethered to the mouse cursor for 6.0 seconds. Inside the lens, internal country borders are crisply drawn and microstate dots/initials become visible, making Alpine/Balkan/Caribbean clusters effortless to snipe.

[3]

Shield Repair

Immediately restores +250 km of Error HP (clamped at 1,000 km max) with a green pulse across the HP bar.

6. Country Metadata Schema & Data Integrity

The codebase must include a clean, self-contained COUNTRIES_DATA dictionary keyed by 3-digit ISO numeric strings ("004" through "894") matching world-atlas/countries-50m.json.

TypeScript / JSON Data Structure

interface CountryMeta {
  isoNumeric: string;       // 3-digit padded string matching world-atlas ID (e.g., "438")
  name: string;             // Display name (e.g., "Liechtenstein")
  region: "Europe" | "Asia" | "Americas" | "Africa" | "Oceania";
  tier: 1 | 2 | 3;          // 1 = Large/Famous (Wave 1 pool), 2 = Medium, 3 = Microstate/Hard
  isMicrostate: boolean;    // Enables 14px invisible hit-assist circle
  capital: string;          // e.g., "Vaduz"
  capitalCoords: [number, number]; // [longitude, latitude], e.g., [9.5209, 47.1410]
  nerdClues: string[];      // 2-3 clues for Wave 3 (capitals, borders, physical features)
}


Example Entries (Demonstrating Clue Quality)

Liechtenstein ("438"):

capital: "Vaduz", capitalCoords: [9.5209, 47.1410], isMicrostate: true

nerdClues: ["Capital: Vaduz", "Doubly landlocked Alpine microstate wedged between Switzerland and Austria", "Rhine River forms its entire western border"]

Kazakhstan ("398"):

capital: "Astana", capitalCoords: [71.4491, 51.1694], isMicrostate: false

nerdClues: ["Capital: Astana", "World's largest landlocked country, spanning Central Asia and Eastern Europe", "Borders the northeast Caspian Sea and contains the northern Aral Sea"]

Bolivia ("068"):

capital: "La Paz / Sucre", capitalCoords: [-68.1193, -16.4897], isMicrostate: false

nerdClues: ["Administrative capital: La Paz; Constitutional capital: Sucre", "Landlocked South American nation sharing Lake Titicaca with Peru", "Home to the Salar de Uyuni, the world's largest salt flat"]

Implementation Requirement for AI Agent: Populate complete metadata for all playable countries across Europe (all ~44 sovereign European nations including microstates), Asia, Americas, and Africa so every region mode is 100% playable out-of-the-box without missing IDs. Only include TopoJSON features in the active prompt pool if they have a matching entry in COUNTRIES_DATA (preventing unclickable disputed territories or Antarctica from soft-locking the game).

7. Session & All-Time Score Persistence

To satisfy explicit per-session high-score tracking alongside long-term personal records, implement a dual-storage persistence layer:

7.1 Session High-Score Tracker (window.sessionStorage)

Storage Key: geoblitz_session_stats_v1

Behavior: Persists across replays within the active browser tab/session, and automatically resets to 0 when the user opens a fresh session.

Schema:

{
  "sessionHighScore": 4850,
  "sessionBestStreak": 11,
  "sessionHighestWave": 3,
  "gamesPlayedThisSession": 4
}


Live HUD Display: Always visible in the top-right HUD pill (SESSION BEST: 4,850). Updates immediately in real time whenever currentScore > sessionHighScore during an active run, turning gold (#F6E05E) to signal a live session record.

7.2 All-Time Personal Best (window.localStorage)

Storage Key: geoblitz_alltime_stats_v1

Schema:

{
  "allTimeHighScore": 9200,
  "allTimeBestStreak": 19,
  "recentRuns": [
    { "date": "2026-12-01T19:00:00Z", "region": "Europe", "score": 4850, "wave": 3 }
  ]
}


Stores the top 5 recent runs (capped at 5 entries) displayed compactly on the Game Over summary card.

8. Procedural Web Audio Synthesizer (Zero External Audio Files)

Include a lightweight SoundFX module using window.AudioContext (initialized on first user click, with a Mute toggle icon [M] in the top HUD):

Pinpoint Hit: Crisp, short sine/triangle chime (523.25 Hz C5 $\rightarrow$ 783.99 Hz G5 over 90ms)—pitch shifts slightly upward with the current streak count.

Capital Bullseye: Bright harmonic two-note sparkle (1046.5 Hz C6 + 1318.5 Hz E6).

Miss / HP Damage: Low muted percussive thud (140 Hz $\rightarrow$ 65 Hz sawtooth with low-pass filter over 180ms).

Border Pulse ([1]): Deep submarine sonar ping (440 Hz sine with 600ms exponential decay).

Shield Repair ([3]): Rising triad arpeggio (330 Hz, 440 Hz, 659 Hz).

Game Over: Descending minor two-tone (392 Hz $\rightarrow$ 293.66 Hz).

9. Responsive Framing, Controls & Verification Checklist

9.1 Dynamic Map Projection & Framing

Compute bounding boxes dynamically per selected region using projection.fitExtent([[padding, topHudOffset], [width - padding, height - bottomHudOffset]], regionFeatureCollection).

Attach a debounced window.resize listener so resizing the browser window smoothly re-fits the SVG map without resetting the active game state.

Support optional mouse-wheel zoom and drag-pan (d3-zoom) with a quick [R] key to reset camera framing back to the region's default fitExtent.

9.2 Complete Keyboard Shortcuts

Space / Enter: Start Game (on Start Screen) or Instant Replay (on Game Over Screen).

1: Trigger Border Pulse.

2: Trigger Sniper Zoom.

3: Trigger Shield Repair.

R: Reset map zoom/pan to default regional framing.

M: Toggle Web Audio sound effects on/off.

9.3 Acceptance Criteria for Google Antigravity

Zero Broken Dependencies: App loads countries-50m.json cleanly, shows a sleek minimalist loading indicator while fetching TopoJSON, and renders the raised-relief map within 1 second.

No Dead Prompts: Every country queued in ACTIVE_PROMPT exists both in COUNTRIES_DATA and in the rendered TopoJSON layer.

Microstates Are Fair: Clicking within 14px of Liechtenstein, Monaco, Andorra, San Marino, Vatican City, or Malta registers as a 0 km hit.

Session High Score Works: Playing two consecutive runs in the same tab updates SESSION BEST if the second run beats the first, persists across replay clicks, and resets cleanly in a new tab.

Visual Polish: Ocean gradient, landmass drop shadow, subtle paper grain, live lat/lon cursor readout, geodesic miss arcs, and frosted-glass HUD pills render without overlapping or clipping on standard desktop viewports (1280×720 and 1920×1080).