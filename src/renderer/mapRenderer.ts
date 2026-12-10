import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { GeoProjection } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';
import type { ZoomBehavior, ZoomTransform } from 'd3-zoom';
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson';
import * as topojson from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { COUNTRIES_DATA } from '../data/countriesData';
import {
  MICROSTATE_RADIUS_PX,
  buildGreatCircleCoords,
  getMicrostateAnchor,
} from '../engine/geoMath';
import type {
  CompassPingData,
  CountryFeature,
  CountryMeta,
  HitResult,
  PlayableRegion,
  RunMissRecord,
} from '../types';

export type LensMode = 'off' | 'loupe' | 'xray';

export const INK_WASH_PALETTE = [
  '#4E8D7C', // Sage
  '#C8963E', // Ochre
  '#C45B4D', // Terracotta
  '#4A7C9B', // Slate Blue
  '#7A8B53', // Olive
] as const;

interface RegionFraming {
  rotateLon: number;
  bbox: [[number, number], [number, number]]; // [[minLon, minLat], [maxLon, maxLat]]
}

const REGION_FRAMING: Record<PlayableRegion, RegionFraming> = {
  Europe: {
    rotateLon: -14,
    bbox: [
      [-23, 34.8],
      [42, 70.5],
    ],
  },
  Asia: {
    rotateLon: -92,
    bbox: [
      [26, -10.5],
      [146, 56],
    ],
  },
  Americas: {
    rotateLon: 84,
    bbox: [
      [-158, -56],
      [-34, 71],
    ],
  },
  Africa: {
    rotateLon: -18,
    bbox: [
      [-24, -36],
      [58, 37.5],
    ],
  },
  World: {
    rotateLon: -10,
    bbox: [
      [-170, -56],
      [175, 76],
    ],
  },
};

function makeBoundingBoxFeature(
  bbox: [[number, number], [number, number]]
): Feature<Polygon> {
  const [[minLon, minLat], [maxLon, maxLat]] = bbox;
  const pts: [number, number][] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    pts.push([minLon + ((maxLon - minLon) * i) / steps, minLat]);
  }
  for (let i = 1; i <= steps; i++) {
    pts.push([maxLon, minLat + ((maxLat - minLat) * i) / steps]);
  }
  for (let i = 1; i <= steps; i++) {
    pts.push([maxLon - ((maxLon - minLon) * i) / steps, maxLat]);
  }
  for (let i = 1; i <= steps; i++) {
    pts.push([minLon, maxLat - ((maxLat - minLat) * i) / steps]);
  }
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [pts],
    },
  };
}

function getMicrostateLabel(meta: CountryMeta): string {
  const custom: Record<string, string> = {
    '020': 'AD',
    '438': 'LI',
    '442': 'LU',
    '470': 'MT',
    '492': 'MC',
    '674': 'SM',
    '336': 'VA',
    '702': 'SG',
    '048': 'BH',
    '096': 'BN',
    '462': 'MV',
    '275': 'PS',
    '174': 'KM',
    '480': 'MU',
    '690': 'SC',
    '132': 'CV',
    '678': 'ST',
    '028': 'AG',
    '052': 'BB',
    '212': 'DM',
    '308': 'GD',
    '659': 'KN',
    '662': 'LC',
    '670': 'VC',
    '296': 'KI',
    '584': 'MH',
    '583': 'FM',
    '520': 'NR',
    '585': 'PW',
    '882': 'WS',
    '776': 'TO',
  };
  return custom[meta.isoNumeric] ?? meta.name.slice(0, 2).toUpperCase();
}

export interface MapRendererCallbacks {
  onMapClick: (
    lonLat: [number, number],
    mapPx: [number, number],
    zoomScale: number,
    projection: GeoProjection
  ) => void;
  onMouseCoordinates: (lonLat: [number, number] | null) => void;
  onZoomChange?: (scale: number) => void;
  onRightClickLoupeChange?: (active: boolean) => void;
}

interface MicrostateMarkerEls {
  ring: SVGCircleElement;
  dot: SVGCircleElement;
  sniperRing: SVGCircleElement;
  sniperDot: SVGCircleElement;
  sniperLabel: SVGTextElement;
  x: number;
  y: number;
}

export class MapRenderer {
  private svgEl: SVGSVGElement;
  private callbacks: MapRendererCallbacks;

  private topology: Topology<{ countries: GeometryCollection }> | null = null;
  private allFeatures: CountryFeature[] = [];
  private featuresById: Map<string, CountryFeature> = new Map();
  private landGeometry: MultiPolygon | null = null;
  private coastlineMesh: GeoJSON.MultiLineString | null = null;
  private internalBorderMesh: GeoJSON.MultiLineString | null = null;

  private projection: GeoProjection = geoNaturalEarth1();
  private pathGen = geoPath(this.projection);

  private currentRegion: PlayableRegion = 'Europe';
  private currentRotationAngle: 0 | 90 | -90 | 180 = 0;
  private currentTransform: ZoomTransform = zoomIdentity;
  private zoomBehavior: ZoomBehavior<SVGSVGElement, unknown>;
  private zoomAnimRaf: number | null = null;

  private width = window.innerWidth;
  private height = window.innerHeight;
  private pointerDownPos: [number, number] | null = null;
  private cursorScreenPos: [number, number] = [-999, -999];
  private rightMouseDown = false;

  private lensMode: LensMode = 'off';
  private bordersVisible = true;
  private borderOpacity = 0.2;
  private borderPulseActive = false;
  private overdriveActive = false;
  private cryoActive = false;
  private fusionEnabled = false;
  private activeAntipodeCoords: [number, number] | null = null;

  // Cached SVG group references
  private oceanRectEl!: SVGRectElement;
  private viewportGroup!: SVGGElement;
  private graticuleLayer!: SVGGElement;
  private antipodeRefLinesGroup: SVGGElement | null = null;
  private landBaseLayer!: SVGGElement;
  private coastPathEl: SVGPathElement | null = null;
  private countriesLayer!: SVGGElement;
  private microstateMarkersLayer!: SVGGElement;
  private microstateLayer!: SVGGElement;
  private bordersLayer!: SVGGElement;
  private fusionBorderPathEl: SVGPathElement | null = null;
  private fxLayer!: SVGGElement;
  private antipodeBeaconGroup!: SVGGElement;

  // Lens / Optic layer references
  private sniperLayer!: SVGGElement;
  private sniperContentGroup!: SVGGElement;
  private sniperClipCircle!: SVGCircleElement;
  private sniperReticleGroup!: SVGGElement;
  private sniperOuterRingEl!: SVGCircleElement;
  private sniperBadgeRectEl!: SVGRectElement;
  private sniperBadgeTextEl!: SVGTextElement;
  private sniperGratPathEl: SVGPathElement | null = null;
  private sniperCoastPathEl: SVGPathElement | null = null;
  private sniperBorderPathEl: SVGPathElement | null = null;
  private sniperXrayLabelsGroup: SVGGElement | null = null;

  private borderPathEl: SVGPathElement | null = null;
  private countryPathMap: Map<string, SVGPathElement> = new Map();
  private sniperCountryPathMap: Map<string, SVGPathElement> = new Map();
  private microstateCircleMap: Map<string, SVGCircleElement> = new Map();
  private microstateMarkerMap: Map<string, MicrostateMarkerEls> = new Map();
  private claimedIds: Map<string, number> = new Map();
  private revealedCapitals: Set<string> = new Set();

  constructor(svgEl: SVGSVGElement, callbacks: MapRendererCallbacks) {
    this.svgEl = svgEl;
    this.callbacks = callbacks;
    this.initSvgStructure();

    this.zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.85, 18])
      .filter((event: Event) => {
        if (event.type === 'wheel') return true;
        if (event.type === 'mousedown' || event.type === 'pointerdown') {
          return (event as MouseEvent).button === 0;
        }
        return true;
      })
      .wheelDelta((event: WheelEvent) => {
        // Snappier arcade zoom curve for both trackpad pinch and mouse wheel
        const modeScale =
          event.deltaMode === 1 ? 0.08 : event.deltaMode ? 1 : 0.0046;
        const pinchBoost = event.ctrlKey ? 2.6 : 1;
        const raw = -event.deltaY * modeScale * pinchBoost;
        return Math.max(-0.55, Math.min(0.55, raw));
      })
      .on('start', (event) => {
        if (event.sourceEvent) {
          this.cancelZoomAnimation();
        }
      })
      .on('zoom', (event) => {
        this.currentTransform = event.transform;
        this.applyZoomTransform();
        this.callbacks.onZoomChange?.(this.currentTransform.k);
      });

    select(this.svgEl)
      .call(this.zoomBehavior)
      .on('dblclick.zoom', null);

    this.bindPointerEvents();
  }

  private initSvgStructure(): void {
    const ns = 'http://www.w3.org/2000/svg';
    this.svgEl.innerHTML = '';

    const defs = document.createElementNS(ns, 'defs');
    defs.innerHTML = `
      <radialGradient id="ocean-gradient" cx="50%" cy="48%" r="72%" fx="50%" fy="45%">
        <stop offset="0%" stop-color="#16324A" />
        <stop offset="65%" stop-color="#0E2235" />
        <stop offset="100%" stop-color="#091522" />
      </radialGradient>

      <radialGradient id="ocean-gradient-cryo" cx="50%" cy="48%" r="72%" fx="50%" fy="45%">
        <stop offset="0%" stop-color="#0E3A4D" />
        <stop offset="62%" stop-color="#092838" />
        <stop offset="100%" stop-color="#051621" />
      </radialGradient>

      <filter id="land-relief-shadow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#040A10" flood-opacity="0.65" />
      </filter>

      <filter id="atlas-paper-grain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
      </filter>

      <filter id="sonar-glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <clipPath id="sniper-clip">
        <circle id="sniper-clip-circle" cx="-500" cy="-500" r="95" />
      </clipPath>
    `;
    this.svgEl.appendChild(defs);
    this.sniperClipCircle = defs.querySelector('#sniper-clip-circle') as SVGCircleElement;

    // 1. #layer-ocean
    const oceanLayer = document.createElementNS(ns, 'g');
    oceanLayer.id = 'layer-ocean';
    const oceanRect = document.createElementNS(ns, 'rect');
    oceanRect.setAttribute('width', '100%');
    oceanRect.setAttribute('height', '100%');
    oceanRect.setAttribute('fill', 'url(#ocean-gradient)');
    oceanLayer.appendChild(oceanRect);
    this.oceanRectEl = oceanRect;
    this.svgEl.appendChild(oceanLayer);

    // Zoomable map container
    this.viewportGroup = document.createElementNS(ns, 'g');
    this.viewportGroup.id = 'viewport-transform';
    this.svgEl.appendChild(this.viewportGroup);

    // 2. #layer-graticules
    this.graticuleLayer = document.createElementNS(ns, 'g');
    this.graticuleLayer.id = 'layer-graticules';
    this.viewportGroup.appendChild(this.graticuleLayer);

    // 3. #layer-land-base
    this.landBaseLayer = document.createElementNS(ns, 'g');
    this.landBaseLayer.id = 'layer-land-base';
    this.viewportGroup.appendChild(this.landBaseLayer);

    // 4. #layer-countries
    this.countriesLayer = document.createElementNS(ns, 'g');
    this.countriesLayer.id = 'layer-countries';
    this.viewportGroup.appendChild(this.countriesLayer);

    // 5. #layer-borders
    this.bordersLayer = document.createElementNS(ns, 'g');
    this.bordersLayer.id = 'layer-borders';
    this.viewportGroup.appendChild(this.bordersLayer);

    // 6. #layer-microstate-markers (subtle visual atlas rings for microstates)
    this.microstateMarkersLayer = document.createElementNS(ns, 'g');
    this.microstateMarkersLayer.id = 'layer-microstate-markers';
    this.microstateMarkersLayer.setAttribute('pointer-events', 'none');
    this.viewportGroup.appendChild(this.microstateMarkersLayer);

    // 7. #layer-microstate-buffers (invisible 14px circular hit-assist overlays)
    this.microstateLayer = document.createElementNS(ns, 'g');
    this.microstateLayer.id = 'layer-microstate-buffers';
    this.viewportGroup.appendChild(this.microstateLayer);

    // 8. #layer-fx
    this.fxLayer = document.createElementNS(ns, 'g');
    this.fxLayer.id = 'layer-fx';
    this.viewportGroup.appendChild(this.fxLayer);

    this.antipodeBeaconGroup = document.createElementNS(ns, 'g');
    this.antipodeBeaconGroup.id = 'antipode-beacon-group';
    this.antipodeBeaconGroup.setAttribute('pointer-events', 'none');
    this.viewportGroup.appendChild(this.antipodeBeaconGroup);

    // 9. #layer-sniper-lens (screen space, clipped to cursor circle — serves both 3.5x Loupe & 5.0x X-Ray)
    this.sniperLayer = document.createElementNS(ns, 'g');
    this.sniperLayer.id = 'layer-sniper-lens';
    this.sniperLayer.setAttribute('pointer-events', 'none');
    this.sniperLayer.style.display = 'none';

    const sniperClippedWrap = document.createElementNS(ns, 'g');
    sniperClippedWrap.setAttribute('clip-path', 'url(#sniper-clip)');

    const sniperOcean = document.createElementNS(ns, 'rect');
    sniperOcean.setAttribute('width', '100%');
    sniperOcean.setAttribute('height', '100%');
    sniperOcean.setAttribute('fill', '#0D2134');
    sniperClippedWrap.appendChild(sniperOcean);

    this.sniperContentGroup = document.createElementNS(ns, 'g');
    this.sniperContentGroup.id = 'sniper-magnified-content';
    sniperClippedWrap.appendChild(this.sniperContentGroup);
    this.sniperLayer.appendChild(sniperClippedWrap);

    // Precision reticle chrome around lens
    this.sniperReticleGroup = document.createElementNS(ns, 'g');
    this.sniperReticleGroup.innerHTML = `
      <circle id="sniper-outer-ring" cx="0" cy="0" r="95" fill="none" stroke="rgba(148, 197, 235, 0.85)" stroke-width="2" />
      <circle cx="0" cy="0" r="90" fill="none" stroke="rgba(148, 197, 235, 0.25)" stroke-width="1" stroke-dasharray="4 4" />
      <line x1="-15" y1="0" x2="-4" y2="0" stroke="rgba(241, 245, 249, 0.85)" stroke-width="1.2" />
      <line x1="4" y1="0" x2="15" y2="0" stroke="rgba(241, 245, 249, 0.85)" stroke-width="1.2" />
      <line x1="0" y1="-15" x2="0" y2="-4" stroke="rgba(241, 245, 249, 0.85)" stroke-width="1.2" />
      <line x1="0" y1="4" x2="0" y2="15" stroke="rgba(241, 245, 249, 0.85)" stroke-width="1.2" />
      <circle cx="0" cy="0" r="2" fill="#38BDF8" />
      <rect id="sniper-badge-rect" x="-36" y="-111" width="72" height="17" rx="4" fill="rgba(11, 22, 34, 0.92)" stroke="rgba(148, 197, 235, 0.55)" stroke-width="1" />
      <text id="sniper-badge-text" x="0" y="-99.5" text-anchor="middle" fill="#E2E8F0" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">3.5× LOUPE</text>
    `;
    this.sniperOuterRingEl = this.sniperReticleGroup.querySelector('#sniper-outer-ring') as SVGCircleElement;
    this.sniperBadgeRectEl = this.sniperReticleGroup.querySelector('#sniper-badge-rect') as SVGRectElement;
    this.sniperBadgeTextEl = this.sniperReticleGroup.querySelector('#sniper-badge-text') as SVGTextElement;
    this.sniperLayer.appendChild(this.sniperReticleGroup);
    this.svgEl.appendChild(this.sniperLayer);

    // 10. #layer-grain (topmost non-interactive matte paper texture)
    const grainLayer = document.createElementNS(ns, 'g');
    grainLayer.id = 'layer-grain';
    grainLayer.setAttribute('pointer-events', 'none');
    const grainRect = document.createElementNS(ns, 'rect');
    grainRect.setAttribute('width', '100%');
    grainRect.setAttribute('height', '100%');
    grainRect.setAttribute('filter', 'url(#atlas-paper-grain)');
    grainRect.setAttribute('opacity', '0.035');
    grainLayer.appendChild(grainRect);
    this.svgEl.appendChild(grainLayer);
  }

  public loadTopology(
    topo: Topology<{ countries: GeometryCollection }>
  ): {
    featuresById: Map<string, CountryFeature>;
    neighborsById: Map<string, Set<string>>;
  } {
    this.topology = topo;

    const nonAntarcticaGeoms = topo.objects.countries.geometries.filter(
      (g) => String(g.id ?? '').padStart(3, '0') !== '010'
    );
    this.landGeometry = topojson.merge(topo, nonAntarcticaGeoms as never);

    this.coastlineMesh = topojson.mesh(
      topo,
      topo.objects.countries,
      (a, b) => a === b && String(a.id ?? '').padStart(3, '0') !== '010'
    );

    this.internalBorderMesh = topojson.mesh(
      topo,
      topo.objects.countries,
      (a, b) => a !== b
    );

    const fc = topojson.feature(
      topo,
      topo.objects.countries
    ) as unknown as FeatureCollection<Geometry, { name?: string }>;

    this.featuresById.clear();
    this.allFeatures = [];

    for (const raw of fc.features) {
      if (raw.id === undefined || raw.id === null) continue;
      const normId = String(raw.id).padStart(3, '0');
      if (normId === '000' || normId === '010') continue;

      const existing = this.featuresById.get(normId);
      if (existing && raw.geometry && existing.geometry) {
        const toPolys = (g: Geometry) =>
          g.type === 'Polygon'
            ? [g.coordinates]
            : g.type === 'MultiPolygon'
              ? g.coordinates
              : [];
        const merged: MultiPolygon = {
          type: 'MultiPolygon',
          coordinates: [...toPolys(existing.geometry), ...toPolys(raw.geometry)],
        };
        existing.geometry = merged;
      } else {
        const cf: CountryFeature = {
          type: 'Feature',
          id: normId,
          properties: raw.properties ?? {},
          geometry: raw.geometry,
        };
        this.featuresById.set(normId, cf);
        this.allFeatures.push(cf);
      }
    }

    // Build real-time land-border adjacency graph via topojson.neighbors (strictly filtered to COUNTRIES_DATA)
    const rawGeoms = topo.objects.countries.geometries;
    const rawNeighbors = topojson.neighbors(rawGeoms as never);
    const neighborsById = new Map<string, Set<string>>();

    for (let i = 0; i < rawGeoms.length; i++) {
      const idA = String(rawGeoms[i].id ?? '').padStart(3, '0');
      if (!COUNTRIES_DATA[idA] || !this.featuresById.has(idA)) continue;
      if (!neighborsById.has(idA)) neighborsById.set(idA, new Set());

      for (const j of rawNeighbors[i]) {
        const idB = String(rawGeoms[j]?.id ?? '').padStart(3, '0');
        if (idB === idA || !COUNTRIES_DATA[idB] || !this.featuresById.has(idB)) continue;
        neighborsById.get(idA)!.add(idB);
        if (!neighborsById.has(idB)) neighborsById.set(idB, new Set());
        neighborsById.get(idB)!.add(idA);
      }
    }

    this.fitRegion(this.currentRegion, 0, true);
    return { featuresById: this.featuresById, neighborsById };
  }

  public getCursorLonLat(): [number, number] {
    const t = this.currentTransform;
    const sx =
      this.cursorScreenPos[0] >= 0 ? this.cursorScreenPos[0] : this.width / 2;
    const sy =
      this.cursorScreenPos[1] >= 0 ? this.cursorScreenPos[1] : this.height / 2;
    const mapPt: [number, number] = [(sx - t.x) / t.k, (sy - t.y) / t.k];
    const inv = this.projection.invert?.(mapPt);
    if (inv && Number.isFinite(inv[0]) && Number.isFinite(inv[1])) {
      return [inv[0], inv[1]];
    }
    const centerMapPt: [number, number] = [
      (this.width / 2 - t.x) / t.k,
      (this.height / 2 - t.y) / t.k,
    ];
    const fallback = this.projection.invert?.(centerMapPt);
    return fallback && Number.isFinite(fallback[0]) ? [fallback[0], fallback[1]] : [0, 20];
  }

  public getProjection(): GeoProjection {
    return this.projection;
  }

  public getZoomScale(): number {
    return this.currentTransform.k;
  }

  public isCameraZoomedOrPanned(): boolean {
    const t = this.currentTransform;
    return Math.abs(t.k - 1) > 0.04 || Math.abs(t.x) > 8 || Math.abs(t.y) > 8;
  }

  public fitRegion(
    region: PlayableRegion,
    rotationAngle: 0 | 90 | -90 | 180 = 0,
    resetZoom = true
  ): void {
    this.cancelZoomAnimation();
    this.currentRegion = region;
    this.currentRotationAngle = rotationAngle;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    const framing = REGION_FRAMING[region];
    const boundsFeature = makeBoundingBoxFeature(framing.bbox);

    const padX = Math.max(28, Math.round(this.width * 0.035));
    const topHudOffset = 108;
    const bottomHudOffset = 94;

    this.projection = geoNaturalEarth1()
      .rotate([framing.rotateLon, 0, 0])
      .angle(rotationAngle)
      .fitExtent(
        [
          [padX, topHudOffset],
          [this.width - padX, this.height - bottomHudOffset],
        ],
        boundsFeature
      );

    this.pathGen = geoPath(this.projection);

    if (resetZoom) {
      this.currentTransform = zoomIdentity;
      select(this.svgEl).call(this.zoomBehavior.transform, zoomIdentity);
      this.callbacks.onZoomChange?.(1);
    }

    this.renderBaseMap();
    this.applyZoomTransform();
    this.syncClaimedColors(this.claimedIds);
    this.syncLensVisualMode();
    this.setOverdriveActive(this.overdriveActive);
    this.updateTerritoryFusionBorders(this.fusionEnabled, this.claimedIds);
    this.setAntipodeBeacon(this.activeAntipodeCoords);
  }

  private cancelZoomAnimation(): void {
    if (this.zoomAnimRaf !== null) {
      window.cancelAnimationFrame(this.zoomAnimRaf);
      this.zoomAnimRaf = null;
    }
  }

  private animateZoomTo(target: ZoomTransform, durationMs = 220): void {
    this.cancelZoomAnimation();
    const startT = this.currentTransform;
    const startTime = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / durationMs);
      const ease = 1 - Math.pow(1 - p, 3);
      const k = startT.k + (target.k - startT.k) * ease;
      const x = startT.x + (target.x - startT.x) * ease;
      const y = startT.y + (target.y - startT.y) * ease;
      const interp = zoomIdentity.translate(x, y).scale(k);
      select(this.svgEl).call(this.zoomBehavior.transform, interp);

      if (p < 1) {
        this.zoomAnimRaf = window.requestAnimationFrame(step);
      } else {
        this.zoomAnimRaf = null;
      }
    };
    this.zoomAnimRaf = window.requestAnimationFrame(step);
  }

  public zoomBy(factor: number, anchorScreen?: [number, number]): void {
    const t = this.currentTransform;
    const nextK = Math.max(0.85, Math.min(18, t.k * factor));
    const [ax, ay] =
      anchorScreen && anchorScreen[0] >= 0 && anchorScreen[1] >= 0
        ? anchorScreen
        : this.cursorScreenPos[0] >= 0
          ? this.cursorScreenPos
          : [this.width / 2, this.height / 2];

    const mapX = (ax - t.x) / t.k;
    const mapY = (ay - t.y) / t.k;
    const nextX = ax - mapX * nextK;
    const nextY = ay - mapY * nextK;

    this.animateZoomTo(zoomIdentity.translate(nextX, nextY).scale(nextK), 170);
  }

  public resetCamera(animate = true): void {
    if (!animate) {
      this.cancelZoomAnimation();
      this.currentTransform = zoomIdentity;
      select(this.svgEl).call(this.zoomBehavior.transform, zoomIdentity);
      this.applyZoomTransform();
      this.callbacks.onZoomChange?.(1);
      return;
    }
    this.animateZoomTo(zoomIdentity, 240);
  }

  public handleResize(): void {
    if (!this.topology) return;
    this.fitRegion(this.currentRegion, this.currentRotationAngle, false);
  }

  private getActiveRegionMicrostates(): CountryMeta[] {
    return Object.values(COUNTRIES_DATA).filter((meta) => {
      if (!meta.isMicrostate) return false;
      if (!this.featuresById.has(meta.isoNumeric)) return false;
      if (this.currentRegion === 'World') return true;
      return meta.region === this.currentRegion;
    });
  }

  private renderBaseMap(): void {
    const ns = 'http://www.w3.org/2000/svg';

    // 1. Graticules + Antipode Equator/Prime Meridian reference lines
    this.graticuleLayer.innerHTML = '';
    const gratPath = document.createElementNS(ns, 'path');
    gratPath.setAttribute('d', this.pathGen(geoGraticule10()) ?? '');
    gratPath.setAttribute('fill', 'none');
    gratPath.setAttribute('stroke', 'rgba(148, 197, 235, 0.12)');
    gratPath.setAttribute('stroke-width', '0.75');
    gratPath.setAttribute('class', 'graticule-path');
    this.graticuleLayer.appendChild(gratPath);

    const refGroup = document.createElementNS(ns, 'g');
    refGroup.id = 'antipode-reference-lines';
    refGroup.style.display = this.activeAntipodeCoords ? 'block' : 'none';
    const eqCoords: [number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 6) eqCoords.push([lon, 0]);
    const pmCoords: [number, number][] = [];
    for (let lat = -84; lat <= 84; lat += 4) pmCoords.push([0, lat]);

    for (const coords of [eqCoords, pmCoords]) {
      const refPath = document.createElementNS(ns, 'path');
      refPath.setAttribute(
        'd',
        this.pathGen({ type: 'LineString', coordinates: coords }) ?? ''
      );
      refPath.setAttribute('fill', 'none');
      refPath.setAttribute('stroke', 'rgba(246, 224, 94, 0.45)');
      refPath.setAttribute('stroke-width', '1.1');
      refPath.setAttribute('stroke-dasharray', '5 5');
      refPath.setAttribute('class', 'antipode-ref-line');
      refGroup.appendChild(refPath);
    }
    this.graticuleLayer.appendChild(refGroup);
    this.antipodeRefLinesGroup = refGroup;

    // 2. Unified landmass relief base + coastal rim highlight
    this.landBaseLayer.innerHTML = '';
    if (this.landGeometry) {
      const landPath = document.createElementNS(ns, 'path');
      landPath.setAttribute('d', this.pathGen(this.landGeometry) ?? '');
      landPath.setAttribute('fill', '#243442');
      landPath.setAttribute('filter', 'url(#land-relief-shadow)');
      this.landBaseLayer.appendChild(landPath);
    }
    if (this.coastlineMesh) {
      const coastPath = document.createElementNS(ns, 'path');
      coastPath.setAttribute('d', this.pathGen(this.coastlineMesh) ?? '');
      coastPath.setAttribute('fill', 'none');
      coastPath.setAttribute('stroke', '#5B8FB9');
      coastPath.setAttribute('stroke-width', '1.2');
      coastPath.setAttribute('stroke-linejoin', 'round');
      coastPath.setAttribute('class', 'coast-rim-path');
      this.landBaseLayer.appendChild(coastPath);
      this.coastPathEl = coastPath;
    }

    // 3. Individual interactive countries
    this.countriesLayer.innerHTML = '';
    this.countryPathMap.clear();
    for (const feat of this.allFeatures) {
      const d = this.pathGen(feat);
      if (!d) continue;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      p.setAttribute('data-iso', feat.id);
      p.setAttribute('class', 'country-polygon');
      p.setAttribute('fill', '#243442');
      p.setAttribute('fill-opacity', '0.001');
      this.countriesLayer.appendChild(p);
      this.countryPathMap.set(feat.id, p);
    }

    // 4. Internal political borders + Border-Hop territory fusion borders (#F6AD55)
    this.bordersLayer.innerHTML = '';
    if (this.internalBorderMesh) {
      const borderPath = document.createElementNS(ns, 'path');
      borderPath.setAttribute('d', this.pathGen(this.internalBorderMesh) ?? '');
      borderPath.setAttribute('fill', 'none');
      borderPath.setAttribute('stroke', 'rgba(255, 255, 255, 0.18)');
      borderPath.setAttribute('stroke-width', '0.8');
      borderPath.setAttribute('stroke-linejoin', 'round');
      borderPath.setAttribute('pointer-events', 'none');
      borderPath.setAttribute('class', 'internal-borders-path');
      this.bordersLayer.appendChild(borderPath);
      this.borderPathEl = borderPath;
    }

    const fusionPath = document.createElementNS(ns, 'path');
    fusionPath.id = 'territory-fusion-borders';
    fusionPath.setAttribute('fill', 'none');
    fusionPath.setAttribute('stroke', '#F6AD55');
    fusionPath.setAttribute('stroke-width', '1.5');
    fusionPath.setAttribute('stroke-linejoin', 'round');
    fusionPath.setAttribute('stroke-linecap', 'round');
    fusionPath.setAttribute('pointer-events', 'none');
    this.bordersLayer.appendChild(fusionPath);
    this.fusionBorderPathEl = fusionPath;

    // 5. Microstate visual anchor rings + invisible 14px circular hit-assist buffers
    this.microstateMarkersLayer.innerHTML = '';
    this.microstateLayer.innerHTML = '';
    this.microstateCircleMap.clear();
    this.microstateMarkerMap.clear();

    const activeMicrostates = this.getActiveRegionMicrostates();
    const activeMicrostateSet = new Set(activeMicrostates.map((m) => m.isoNumeric));

    // Invisible 14px hit-assist circles for ALL microstates (so clicks always work)
    for (const meta of Object.values(COUNTRIES_DATA)) {
      if (!meta.isMicrostate) continue;
      const feat = this.featuresById.get(meta.isoNumeric);
      if (!feat) continue;
      const anchor = getMicrostateAnchor(feat, meta);
      const xy = this.projection(anchor);
      if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) continue;

      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', xy[0].toFixed(2));
      c.setAttribute('cy', xy[1].toFixed(2));
      c.setAttribute('r', String(MICROSTATE_RADIUS_PX));
      c.setAttribute('data-microstate-iso', meta.isoNumeric);
      c.setAttribute('fill', 'transparent');
      c.setAttribute('opacity', '0');
      c.setAttribute('pointer-events', 'all');
      c.setAttribute('class', 'microstate-buffer');

      if (activeMicrostateSet.has(meta.isoNumeric)) {
        c.addEventListener('pointerenter', () => {
          const m = this.microstateMarkerMap.get(meta.isoNumeric);
          if (m) m.ring.classList.add('hovered');
        });
        c.addEventListener('pointerleave', () => {
          const m = this.microstateMarkerMap.get(meta.isoNumeric);
          if (m) m.ring.classList.remove('hovered');
        });
      }

      this.microstateLayer.appendChild(c);
      this.microstateCircleMap.set(meta.isoNumeric, c);
    }

    // 6. Build magnified Sniper / Loupe Lens content + regional microstate rings
    this.renderSniperAndMicrostateMarkers(activeMicrostates);
  }

  private renderSniperAndMicrostateMarkers(activeMicrostates: CountryMeta[]): void {
    const ns = 'http://www.w3.org/2000/svg';
    this.sniperContentGroup.innerHTML = '';
    this.sniperCountryPathMap.clear();

    // Graticule inside lens
    const gPath = document.createElementNS(ns, 'path');
    gPath.setAttribute('d', this.pathGen(geoGraticule10()) ?? '');
    gPath.setAttribute('fill', 'none');
    gPath.setAttribute('stroke', 'rgba(148, 197, 235, 0.14)');
    gPath.setAttribute('stroke-width', '0.35');
    this.sniperContentGroup.appendChild(gPath);
    this.sniperGratPathEl = gPath;

    // Land base inside lens
    if (this.landGeometry) {
      const lPath = document.createElementNS(ns, 'path');
      lPath.setAttribute('d', this.pathGen(this.landGeometry) ?? '');
      lPath.setAttribute('fill', '#273A4A');
      this.sniperContentGroup.appendChild(lPath);
    }

    // Country polygons inside lens
    for (const feat of this.allFeatures) {
      const d = this.pathGen(feat);
      if (!d) continue;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', '#273A4A');
      p.setAttribute('fill-opacity', '0.001');
      this.sniperContentGroup.appendChild(p);
      this.sniperCountryPathMap.set(feat.id, p);
    }

    // Coastline inside lens
    if (this.coastlineMesh) {
      const cPath = document.createElementNS(ns, 'path');
      cPath.setAttribute('d', this.pathGen(this.coastlineMesh) ?? '');
      cPath.setAttribute('fill', 'none');
      cPath.setAttribute('stroke', '#6FB2DF');
      cPath.setAttribute('stroke-width', '0.55');
      this.sniperContentGroup.appendChild(cPath);
      this.sniperCoastPathEl = cPath;
    }

    // Internal borders inside lens (visibility controlled by lensMode + wave state!)
    if (this.internalBorderMesh) {
      const bPath = document.createElementNS(ns, 'path');
      bPath.setAttribute('d', this.pathGen(this.internalBorderMesh) ?? '');
      bPath.setAttribute('fill', 'none');
      bPath.setAttribute('stroke', 'rgba(125, 211, 252, 0.72)');
      bPath.setAttribute('stroke-width', '0.45');
      this.sniperContentGroup.appendChild(bPath);
      this.sniperBorderPathEl = bPath;
    }

    // Microstate markers group inside lens + X-Ray labels group
    const lensMarkersGroup = document.createElementNS(ns, 'g');
    const xrayLabelsGroup = document.createElementNS(ns, 'g');
    this.sniperContentGroup.appendChild(lensMarkersGroup);
    this.sniperContentGroup.appendChild(xrayLabelsGroup);
    this.sniperXrayLabelsGroup = xrayLabelsGroup;

    const ringBaseR = this.currentRegion === 'World' ? 3.8 : 4.8;

    for (const meta of activeMicrostates) {
      const feat = this.featuresById.get(meta.isoNumeric);
      if (!feat) continue;
      const anchor = getMicrostateAnchor(feat, meta);
      const xy = this.projection(anchor);
      if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) continue;

      const xStr = xy[0].toFixed(2);
      const yStr = xy[1].toFixed(2);

      // Main map subtle atlas anchor ring
      const ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('cx', xStr);
      ring.setAttribute('cy', yStr);
      ring.setAttribute('r', String(ringBaseR));
      ring.setAttribute('class', 'microstate-ring');
      ring.setAttribute('fill', 'rgba(148, 197, 235, 0.14)');
      ring.setAttribute('stroke', 'rgba(226, 232, 240, 0.62)');
      ring.setAttribute('stroke-width', '1.05');
      this.microstateMarkersLayer.appendChild(ring);

      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', xStr);
      dot.setAttribute('cy', yStr);
      dot.setAttribute('r', '1.4');
      dot.setAttribute('class', 'microstate-dot');
      dot.setAttribute('fill', 'rgba(241, 245, 249, 0.82)');
      this.microstateMarkersLayer.appendChild(dot);

      // Magnified lens ring + dot
      const sniperRing = document.createElementNS(ns, 'circle');
      sniperRing.setAttribute('cx', xStr);
      sniperRing.setAttribute('cy', yStr);
      sniperRing.setAttribute('r', '1.8');
      sniperRing.setAttribute('fill', 'rgba(148, 197, 235, 0.18)');
      sniperRing.setAttribute('stroke', 'rgba(226, 232, 240, 0.78)');
      sniperRing.setAttribute('stroke-width', '0.4');
      lensMarkersGroup.appendChild(sniperRing);

      const sniperDot = document.createElementNS(ns, 'circle');
      sniperDot.setAttribute('cx', xStr);
      sniperDot.setAttribute('cy', yStr);
      sniperDot.setAttribute('r', '0.7');
      sniperDot.setAttribute('fill', '#F8FAFC');
      lensMarkersGroup.appendChild(sniperDot);

      // X-Ray only 2-letter initial label
      const sniperLabel = document.createElementNS(ns, 'text');
      sniperLabel.setAttribute('x', (xy[0] + 2.4).toFixed(2));
      sniperLabel.setAttribute('y', (xy[1] + 1.0).toFixed(2));
      sniperLabel.setAttribute('fill', '#FDE68A');
      sniperLabel.setAttribute('font-family', 'JetBrains Mono, monospace');
      sniperLabel.setAttribute('font-size', '3.0');
      sniperLabel.setAttribute('font-weight', '700');
      sniperLabel.setAttribute('paint-order', 'stroke');
      sniperLabel.setAttribute('stroke', 'rgba(9, 21, 34, 0.92)');
      sniperLabel.setAttribute('stroke-width', '0.8');
      sniperLabel.textContent = getMicrostateLabel(meta);
      xrayLabelsGroup.appendChild(sniperLabel);

      this.microstateMarkerMap.set(meta.isoNumeric, {
        ring,
        dot,
        sniperRing,
        sniperDot,
        sniperLabel,
        x: xy[0],
        y: xy[1],
      });
    }
  }

  private applyZoomTransform(): void {
    const t = this.currentTransform;
    this.viewportGroup.setAttribute(
      'transform',
      `translate(${t.x.toFixed(2)}, ${t.y.toFixed(2)}) scale(${t.k.toFixed(4)})`
    );

    const invK = 1 / t.k;
    const grat = this.graticuleLayer.querySelector('.graticule-path');
    if (grat) grat.setAttribute('stroke-width', (0.75 * invK).toFixed(3));
    this.graticuleLayer.querySelectorAll('.antipode-ref-line').forEach((line) => {
      line.setAttribute('stroke-width', (1.1 * invK).toFixed(3));
      line.setAttribute('stroke-dasharray', `${(5 * invK).toFixed(2)} ${(5 * invK).toFixed(2)}`);
    });
    const coast = this.landBaseLayer.querySelector('.coast-rim-path');
    if (coast) coast.setAttribute('stroke-width', ((this.overdriveActive ? 1.8 : 1.2) * invK).toFixed(3));
    if (this.borderPathEl) {
      const baseW = this.borderPulseActive ? 1.25 : 0.8;
      this.borderPathEl.setAttribute('stroke-width', (baseW * invK).toFixed(3));
    }
    if (this.fusionBorderPathEl) {
      this.fusionBorderPathEl.setAttribute('stroke-width', (1.5 * invK).toFixed(3));
    }

    // Scale invisible hit-assist circles to maintain 14px screen radius
    const rScaled = (MICROSTATE_RADIUS_PX * invK).toFixed(2);
    this.microstateCircleMap.forEach((circle) => {
      circle.setAttribute('r', rScaled);
    });

    // Scale visual atlas rings gently so they stay crisp & unobtrusive at all zoom levels
    const ringBase = this.currentRegion === 'World' ? 3.8 : 4.8;
    const ringR = (ringBase * invK).toFixed(2);
    const ringStroke = (1.05 * invK).toFixed(3);
    const dotR = (1.4 * invK).toFixed(2);
    this.microstateMarkerMap.forEach((m) => {
      m.ring.setAttribute('r', ringR);
      m.ring.setAttribute('stroke-width', ringStroke);
      m.dot.setAttribute('r', dotR);
    });

    if (this.lensMode !== 'off') {
      this.updateSniperLensPosition();
    }
  }

  public setBorderStyle(opacity: number, pulseActive: boolean): void {
    this.borderOpacity = opacity;
    this.bordersVisible = opacity > 0.05;
    this.borderPulseActive = pulseActive;
    this.countriesLayer.classList.toggle('no-outlines-mode', !this.bordersVisible);

    if (this.borderPathEl) {
      const invK = 1 / this.currentTransform.k;
      if (pulseActive) {
        this.borderPathEl.setAttribute('stroke', '#38BDF8');
        this.borderPathEl.setAttribute('stroke-opacity', '0.85');
        this.borderPathEl.setAttribute('stroke-width', (1.25 * invK).toFixed(3));
      } else {
        this.borderPathEl.setAttribute('stroke', '#FFFFFF');
        this.borderPathEl.setAttribute('stroke-opacity', opacity.toFixed(2));
        this.borderPathEl.setAttribute('stroke-width', (0.8 * invK).toFixed(3));
      }
    }

    this.syncLensVisualMode();
  }

  public setLensMode(mode: LensMode): void {
    if (this.lensMode === mode) return;
    this.lensMode = mode;
    const active = mode !== 'off';
    this.sniperLayer.style.display = active ? 'block' : 'none';
    this.svgEl.classList.toggle('sniper-cursor', active);
    this.syncLensVisualMode();

    if (active) {
      if (this.cursorScreenPos[0] < 0) {
        this.cursorScreenPos = [this.width / 2, this.height / 2];
      }
      this.updateSniperLensPosition();
    }
  }

  private syncLensVisualMode(): void {
    const isXray = this.lensMode === 'xray';

    // Reticle chrome styling
    if (isXray) {
      this.sniperOuterRingEl.setAttribute('stroke', 'rgba(56, 189, 248, 0.95)');
      this.sniperBadgeRectEl.setAttribute('stroke', 'rgba(246, 224, 94, 0.72)');
      this.sniperBadgeTextEl.setAttribute('fill', '#F6E05E');
      this.sniperBadgeTextEl.textContent = '5.0× X-RAY';
    } else {
      this.sniperOuterRingEl.setAttribute('stroke', 'rgba(148, 197, 235, 0.85)');
      this.sniperBadgeRectEl.setAttribute('stroke', 'rgba(148, 197, 235, 0.52)');
      this.sniperBadgeTextEl.setAttribute('fill', '#E2E8F0');
      this.sniperBadgeTextEl.textContent = '3.5× LOUPE';
    }

    // Internal borders inside lens: X-Ray ALWAYS pierces No-Outlines; Free Loupe respects wave rules!
    if (this.sniperBorderPathEl) {
      if (isXray) {
        this.sniperBorderPathEl.setAttribute('stroke', '#38BDF8');
        this.sniperBorderPathEl.setAttribute('stroke-opacity', '0.82');
      } else if (this.borderPulseActive) {
        this.sniperBorderPathEl.setAttribute('stroke', '#38BDF8');
        this.sniperBorderPathEl.setAttribute('stroke-opacity', '0.85');
      } else if (this.bordersVisible) {
        this.sniperBorderPathEl.setAttribute('stroke', '#FFFFFF');
        this.sniperBorderPathEl.setAttribute(
          'stroke-opacity',
          Math.max(0.28, this.borderOpacity).toFixed(2)
        );
      } else {
        this.sniperBorderPathEl.setAttribute('stroke-opacity', '0');
      }
    }

    // 2-letter microstate initials only appear in X-Ray power-up mode
    if (this.sniperXrayLabelsGroup) {
      this.sniperXrayLabelsGroup.style.display = isXray ? 'block' : 'none';
    }
  }

  private updateSniperLensPosition(): void {
    const [cx, cy] = this.cursorScreenPos;
    this.sniperClipCircle.setAttribute('cx', cx.toFixed(1));
    this.sniperClipCircle.setAttribute('cy', cy.toFixed(1));
    this.sniperReticleGroup.setAttribute(
      'transform',
      `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`
    );

    const mag = this.lensMode === 'xray' ? 5.0 : 3.5;
    const t = this.currentTransform;
    const kTotal = t.k * mag;
    const mx = (cx - t.x) / t.k;
    const my = (cy - t.y) / t.k;
    const tx = cx - mx * kTotal;
    const ty = cy - my * kTotal;

    this.sniperContentGroup.setAttribute(
      'transform',
      `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${kTotal.toFixed(4)})`
    );

    // Keep lens strokes & microstate markers razor-sharp regardless of base map zoom
    const invTotal = 1 / kTotal;
    if (this.sniperGratPathEl) {
      this.sniperGratPathEl.setAttribute('stroke-width', (0.75 * invTotal).toFixed(4));
    }
    if (this.sniperCoastPathEl) {
      this.sniperCoastPathEl.setAttribute('stroke-width', (1.35 * invTotal).toFixed(4));
    }
    if (this.sniperBorderPathEl) {
      const bw = this.lensMode === 'xray' ? 1.25 : 0.95;
      this.sniperBorderPathEl.setAttribute('stroke-width', (bw * invTotal).toFixed(4));
    }

    const lRingR = (5.4 * invTotal).toFixed(3);
    const lRingW = (1.2 * invTotal).toFixed(4);
    const lDotR = (1.8 * invTotal).toFixed(3);
    const lFont = (10.5 * invTotal).toFixed(3);
    const lStroke = (2.6 * invTotal).toFixed(3);
    const dx = 7.8 * invTotal;
    const dy = 3.5 * invTotal;

    this.microstateMarkerMap.forEach((m) => {
      m.sniperRing.setAttribute('r', lRingR);
      m.sniperRing.setAttribute('stroke-width', lRingW);
      m.sniperDot.setAttribute('r', lDotR);
      m.sniperLabel.setAttribute('font-size', lFont);
      m.sniperLabel.setAttribute('stroke-width', lStroke);
      m.sniperLabel.setAttribute('x', (m.x + dx).toFixed(3));
      m.sniperLabel.setAttribute('y', (m.y + dy).toFixed(3));
    });
  }

  public syncClaimedColors(claimedIds: Map<string, number>): void {
    this.claimedIds = new Map(claimedIds);
    this.countryPathMap.forEach((pathEl, iso) => {
      const idx = claimedIds.get(iso);
      const sniperEl = this.sniperCountryPathMap.get(iso);
      const marker = this.microstateMarkerMap.get(iso);

      if (idx !== undefined) {
        const color = INK_WASH_PALETTE[idx % INK_WASH_PALETTE.length];
        pathEl.setAttribute('fill', color);
        pathEl.setAttribute('fill-opacity', '0.78');
        pathEl.classList.add('claimed');
        if (sniperEl) {
          sniperEl.setAttribute('fill', color);
          sniperEl.setAttribute('fill-opacity', '0.78');
        }
        if (marker) {
          marker.ring.setAttribute('fill', color);
          marker.ring.setAttribute('fill-opacity', '0.88');
          marker.ring.setAttribute('stroke', '#F8FAFC');
          marker.sniperRing.setAttribute('fill', color);
          marker.sniperRing.setAttribute('fill-opacity', '0.88');
          marker.sniperRing.setAttribute('stroke', '#F8FAFC');
        }
      } else {
        pathEl.setAttribute('fill', '#243442');
        pathEl.setAttribute('fill-opacity', '0.001');
        pathEl.classList.remove('claimed');
        if (sniperEl) {
          sniperEl.setAttribute('fill', '#273A4A');
          sniperEl.setAttribute('fill-opacity', '0.001');
        }
        if (marker) {
          marker.ring.setAttribute('fill', 'rgba(148, 197, 235, 0.14)');
          marker.ring.removeAttribute('fill-opacity');
          marker.ring.setAttribute('stroke', 'rgba(226, 232, 240, 0.62)');
          marker.sniperRing.setAttribute('fill', 'rgba(148, 197, 235, 0.18)');
          marker.sniperRing.removeAttribute('fill-opacity');
          marker.sniperRing.setAttribute('stroke', 'rgba(226, 232, 240, 0.78)');
        }
      }
    });
  }

  public setOverdriveActive(active: boolean): void {
    this.overdriveActive = active;
    if (this.coastPathEl) {
      this.coastPathEl.classList.toggle('overdrive-rim', active);
      const invK = 1 / this.currentTransform.k;
      this.coastPathEl.setAttribute(
        'stroke-width',
        ((active ? 1.8 : 1.2) * invK).toFixed(3)
      );
    }
  }

  public setCryoActive(active: boolean): void {
    if (this.cryoActive === active) return;
    this.cryoActive = active;
    this.oceanRectEl.setAttribute(
      'fill',
      active ? 'url(#ocean-gradient-cryo)' : 'url(#ocean-gradient)'
    );
  }

  public updateTerritoryFusionBorders(
    enabled: boolean,
    claimedIds: ReadonlyMap<string, number>
  ): void {
    this.fusionEnabled = enabled;
    if (!this.fusionBorderPathEl) return;
    if (!enabled || !this.topology || claimedIds.size < 2) {
      this.fusionBorderPathEl.setAttribute('d', '');
      return;
    }

    const fusionMesh = topojson.mesh(
      this.topology,
      this.topology.objects.countries,
      (a, b) => {
        if (a === b) return false;
        const idA = String(a.id ?? '').padStart(3, '0');
        const idB = String(b.id ?? '').padStart(3, '0');
        return idA !== idB && claimedIds.has(idA) && claimedIds.has(idB);
      }
    );
    this.fusionBorderPathEl.setAttribute('d', this.pathGen(fusionMesh) ?? '');
    this.fusionBorderPathEl.setAttribute(
      'stroke-width',
      (1.5 / this.currentTransform.k).toFixed(3)
    );
  }

  public setAntipodeBeacon(antipodeCoords: [number, number] | null): void {
    this.activeAntipodeCoords = antipodeCoords;
    if (this.antipodeRefLinesGroup) {
      this.antipodeRefLinesGroup.style.display = antipodeCoords ? 'block' : 'none';
    }
    this.antipodeBeaconGroup.innerHTML = '';
    if (!antipodeCoords) return;

    const xy = this.projection(antipodeCoords);
    if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return;

    const ns = 'http://www.w3.org/2000/svg';
    const invK = 1 / this.currentTransform.k;
    const x = xy[0].toFixed(2);
    const y = xy[1].toFixed(2);

    const pulseOuter = document.createElementNS(ns, 'circle');
    pulseOuter.setAttribute('cx', x);
    pulseOuter.setAttribute('cy', y);
    pulseOuter.setAttribute('r', (14 * invK).toFixed(2));
    pulseOuter.setAttribute('fill', 'rgba(56, 189, 248, 0.16)');
    pulseOuter.setAttribute('stroke', '#38BDF8');
    pulseOuter.setAttribute('stroke-width', (1.6 * invK).toFixed(2));
    pulseOuter.setAttribute('class', 'antipode-pulse-ring');
    this.antipodeBeaconGroup.appendChild(pulseOuter);

    const core = document.createElementNS(ns, 'circle');
    core.setAttribute('cx', x);
    core.setAttribute('cy', y);
    core.setAttribute('r', (4.5 * invK).toFixed(2));
    core.setAttribute('fill', '#38BDF8');
    core.setAttribute('stroke', '#091522');
    core.setAttribute('stroke-width', (1.2 * invK).toFixed(2));
    core.setAttribute('filter', 'url(#sonar-glow)');
    this.antipodeBeaconGroup.appendChild(core);

    const tag = document.createElementNS(ns, 'text');
    tag.setAttribute('x', x);
    tag.setAttribute('y', (xy[1] - 18 * invK).toFixed(2));
    tag.setAttribute('text-anchor', 'middle');
    tag.setAttribute('fill', '#38BDF8');
    tag.setAttribute('font-family', 'JetBrains Mono, monospace');
    tag.setAttribute('font-size', (10 * invK).toFixed(2));
    tag.setAttribute('font-weight', '700');
    tag.setAttribute('paint-order', 'stroke');
    tag.setAttribute('stroke', 'rgba(9, 21, 34, 0.92)');
    tag.setAttribute('stroke-width', (2.8 * invK).toFixed(2));
    tag.textContent = 'ANTIPODE';
    this.antipodeBeaconGroup.appendChild(tag);
  }

  public showCompassPing(ping: CompassPingData): void {
    const originXy = this.projection(ping.originLonLat);
    if (!originXy || !Number.isFinite(originXy[0]) || !Number.isFinite(originXy[1])) {
      return;
    }

    // Compute exact on-screen great-circle heading (accounts for curved projection & Wave 4+ rotation!)
    const stepLonLat = geoInterpolate(ping.originLonLat, ping.targetLonLat)(0.04);
    const stepXy = this.projection(stepLonLat);
    let screenAngleDeg = ping.bearingDeg - 90;
    if (stepXy && Number.isFinite(stepXy[0]) && Number.isFinite(stepXy[1])) {
      screenAngleDeg =
        (Math.atan2(stepXy[1] - originXy[1], stepXy[0] - originXy[0]) * 180) / Math.PI;
    }

    const ns = 'http://www.w3.org/2000/svg';
    const invK = 1 / this.currentTransform.k;
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('pointer-events', 'none');

    // Origin rangefinder ring
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', originXy[0].toFixed(2));
    ring.setAttribute('cy', originXy[1].toFixed(2));
    ring.setAttribute('r', (6 * invK).toFixed(2));
    ring.setAttribute('fill', 'rgba(56, 189, 248, 0.16)');
    ring.setAttribute('stroke', '#38BDF8');
    ring.setAttribute('stroke-width', (1.5 * invK).toFixed(2));
    g.appendChild(ring);

    // Directional vector chevron pointing along screenAngleDeg
    const chevronGroup = document.createElementNS(ns, 'g');
    chevronGroup.setAttribute(
      'transform',
      `translate(${originXy[0].toFixed(2)}, ${originXy[1].toFixed(2)}) rotate(${screenAngleDeg.toFixed(1)}) scale(${invK.toFixed(4)})`
    );
    chevronGroup.innerHTML = `
      <line x1="6" y1="0" x2="28" y2="0" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round" />
      <path d="M 21 -7 L 31 0 L 21 7" fill="none" stroke="#38BDF8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M 14 -5 L 22 0 L 14 5" fill="none" stroke="rgba(125, 211, 252, 0.7)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    `;
    g.appendChild(chevronGroup);

    // Heading + distance band telemetry label
    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', originXy[0].toFixed(2));
    lbl.setAttribute('y', (originXy[1] - 18 * invK).toFixed(2));
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('fill', '#7DD3FC');
    lbl.setAttribute('font-family', 'JetBrains Mono, monospace');
    lbl.setAttribute('font-size', (11.5 * invK).toFixed(2));
    lbl.setAttribute('font-weight', '700');
    lbl.setAttribute('paint-order', 'stroke');
    lbl.setAttribute('stroke', 'rgba(9, 21, 34, 0.94)');
    lbl.setAttribute('stroke-width', (3.2 * invK).toFixed(2));
    lbl.textContent = `${String(ping.bearingDeg).padStart(3, '0')}° ${ping.cardinal} • ${ping.distanceBand}`;
    g.appendChild(lbl);

    this.fxLayer.appendChild(g);

    const start = performance.now();
    const duration = 2000;
    const anim = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const opacity = p > 0.72 ? (1 - p) / 0.28 : 1;
      g.setAttribute('opacity', opacity.toFixed(2));
      if (p < 1) requestAnimationFrame(anim);
      else g.remove();
    };
    requestAnimationFrame(anim);
  }

  public markAnchorCapital(country: CountryMeta): void {
    if (this.revealedCapitals.has(country.isoNumeric)) return;
    this.revealedCapitals.add(country.isoNumeric);
    const capXy = this.projection(country.capitalCoords);
    if (!capXy || !Number.isFinite(capXy[0]) || !Number.isFinite(capXy[1])) return;

    const ns = 'http://www.w3.org/2000/svg';
    const invK = 1 / this.currentTransform.k;
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'capital-pinpoint');
    g.setAttribute('pointer-events', 'none');

    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', capXy[0].toFixed(2));
    dot.setAttribute('cy', capXy[1].toFixed(2));
    dot.setAttribute('r', (3.4 * invK).toFixed(2));
    dot.setAttribute('fill', '#F6AD55');
    dot.setAttribute('stroke', '#091522');
    dot.setAttribute('stroke-width', (1 * invK).toFixed(2));
    g.appendChild(dot);

    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', (capXy[0] + 5 * invK).toFixed(2));
    lbl.setAttribute('y', (capXy[1] + 2.8 * invK).toFixed(2));
    lbl.setAttribute('fill', '#FBD38D');
    lbl.setAttribute('font-family', 'Inter, system-ui, sans-serif');
    lbl.setAttribute('font-size', (9.5 * invK).toFixed(2));
    lbl.setAttribute('font-weight', '700');
    lbl.setAttribute('paint-order', 'stroke');
    lbl.setAttribute('stroke', 'rgba(9, 21, 34, 0.9)');
    lbl.setAttribute('stroke-width', (2.6 * invK).toFixed(2));
    lbl.textContent = `${country.name} ★`;
    g.appendChild(lbl);

    this.fxLayer.appendChild(g);
  }

  public renderDebriefMiniMap(
    targetSvg: SVGSVGElement,
    region: PlayableRegion,
    claimedIds: Map<string, number>,
    runMisses: RunMissRecord[]
  ): void {
    const ns = 'http://www.w3.org/2000/svg';
    const w = 460;
    const h = 164;
    targetSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    targetSvg.innerHTML = '';

    const framing = REGION_FRAMING[region];
    const boundsFeature = makeBoundingBoxFeature(framing.bbox);
    const miniProj = geoNaturalEarth1()
      .rotate([framing.rotateLon, 0, 0])
      .fitExtent(
        [
          [10, 8],
          [w - 10, h - 8],
        ],
        boundsFeature
      );
    const miniPath = geoPath(miniProj);

    // Ocean backdrop
    const bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', String(w));
    bg.setAttribute('height', String(h));
    bg.setAttribute('fill', '#0B1D2E');
    targetSvg.appendChild(bg);

    // Subtle graticules
    const grat = document.createElementNS(ns, 'path');
    grat.setAttribute('d', miniPath(geoGraticule10()) ?? '');
    grat.setAttribute('fill', 'none');
    grat.setAttribute('stroke', 'rgba(148, 197, 235, 0.1)');
    grat.setAttribute('stroke-width', '0.5');
    targetSvg.appendChild(grat);

    // Landmass silhouette
    if (this.landGeometry) {
      const land = document.createElementNS(ns, 'path');
      land.setAttribute('d', miniPath(this.landGeometry) ?? '');
      land.setAttribute('fill', '#1E2F3E');
      targetSvg.appendChild(land);
    }

    // Claimed countries in emerald-sage
    claimedIds.forEach((_idx, iso) => {
      const feat = this.featuresById.get(iso);
      if (!feat) return;
      const d = miniPath(feat);
      if (!d) return;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', '#38B2AC');
      p.setAttribute('fill-opacity', '0.78');
      targetSvg.appendChild(p);
    });

    // Coastline rim
    if (this.coastlineMesh) {
      const coast = document.createElementNS(ns, 'path');
      coast.setAttribute('d', miniPath(this.coastlineMesh) ?? '');
      coast.setAttribute('fill', 'none');
      coast.setAttribute('stroke', '#5B8FB9');
      coast.setAttribute('stroke-width', '0.7');
      targetSvg.appendChild(coast);
    }

    // Every red geodesic miss arc from the completed run
    for (const miss of runMisses) {
      const arcCoords = buildGreatCircleCoords(
        miss.clickLonLat,
        miss.nearestBorderPoint,
        24
      );
      const arcD = miniPath({ type: 'LineString', coordinates: arcCoords });
      if (arcD) {
        const arc = document.createElementNS(ns, 'path');
        arc.setAttribute('d', arcD);
        arc.setAttribute('fill', 'none');
        arc.setAttribute('stroke', '#FF5A5F');
        arc.setAttribute('stroke-width', '1.35');
        arc.setAttribute('stroke-dasharray', '3 2.5');
        arc.setAttribute('stroke-opacity', '0.9');
        targetSvg.appendChild(arc);
      }

      const oXy = miniProj(miss.clickLonLat);
      if (oXy) {
        const oDot = document.createElementNS(ns, 'circle');
        oDot.setAttribute('cx', oXy[0].toFixed(1));
        oDot.setAttribute('cy', oXy[1].toFixed(1));
        oDot.setAttribute('r', '2.2');
        oDot.setAttribute('fill', '#FF5A5F');
        targetSvg.appendChild(oDot);
      }

      const tXy = miniProj(miss.nearestBorderPoint);
      if (tXy) {
        const tDot = document.createElementNS(ns, 'circle');
        tDot.setAttribute('cx', tXy[0].toFixed(1));
        tDot.setAttribute('cy', tXy[1].toFixed(1));
        tDot.setAttribute('r', '2.5');
        tDot.setAttribute('fill', '#F6E05E');
        targetSvg.appendChild(tDot);
      }
    }
  }

  public clearRunVisuals(): void {
    this.fxLayer.innerHTML = '';
    this.antipodeBeaconGroup.innerHTML = '';
    this.activeAntipodeCoords = null;
    if (this.antipodeRefLinesGroup) {
      this.antipodeRefLinesGroup.style.display = 'none';
    }
    this.revealedCapitals.clear();
    this.setOverdriveActive(false);
    this.setCryoActive(false);
    this.syncClaimedColors(new Map());
    this.updateTerritoryFusionBorders(false, new Map());
  }

  public showBorderPulseSonar(): void {
    const ns = 'http://www.w3.org/2000/svg';
    const cx = (this.width / 2 - this.currentTransform.x) / this.currentTransform.k;
    const cy = (this.height / 2 - this.currentTransform.y) / this.currentTransform.k;
    const maxR = (Math.hypot(this.width, this.height) * 0.6) / this.currentTransform.k;

    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', cx.toFixed(1));
    ring.setAttribute('cy', cy.toFixed(1));
    ring.setAttribute('r', '8');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#38BDF8');
    ring.setAttribute('stroke-width', (2.5 / this.currentTransform.k).toFixed(2));
    ring.setAttribute('filter', 'url(#sonar-glow)');
    ring.setAttribute('pointer-events', 'none');
    this.fxLayer.appendChild(ring);

    const start = performance.now();
    const duration = 1200;
    const animate = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      ring.setAttribute('r', (8 + maxR * eased).toFixed(1));
      ring.setAttribute('stroke-opacity', ((1 - p) * 0.85).toFixed(3));
      if (p < 1) {
        requestAnimationFrame(animate);
      } else {
        ring.remove();
      }
    };
    requestAnimationFrame(animate);
  }

  public showHitFeedback(result: HitResult): void {
    const ns = 'http://www.w3.org/2000/svg';
    const invK = 1 / this.currentTransform.k;

    if (!this.revealedCapitals.has(result.country.isoNumeric)) {
      this.revealedCapitals.add(result.country.isoNumeric);
      const capXy = this.projection(result.country.capitalCoords);
      if (capXy && Number.isFinite(capXy[0]) && Number.isFinite(capXy[1])) {
        const g = document.createElementNS(ns, 'g');
        g.setAttribute('class', 'capital-pinpoint');
        g.setAttribute('pointer-events', 'none');

        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', capXy[0].toFixed(2));
        dot.setAttribute('cy', capXy[1].toFixed(2));
        dot.setAttribute('r', (2.8 * invK).toFixed(2));
        dot.setAttribute('fill', result.isBullseye ? '#F6E05E' : '#F8FAFC');
        dot.setAttribute('stroke', '#091522');
        dot.setAttribute('stroke-width', (0.9 * invK).toFixed(2));
        g.appendChild(dot);

        const lbl = document.createElementNS(ns, 'text');
        lbl.setAttribute('x', (capXy[0] + 4.5 * invK).toFixed(2));
        lbl.setAttribute('y', (capXy[1] + 2.5 * invK).toFixed(2));
        lbl.setAttribute('fill', 'rgba(241, 245, 249, 0.86)');
        lbl.setAttribute('font-family', 'Inter, system-ui, sans-serif');
        lbl.setAttribute('font-size', (9 * invK).toFixed(2));
        lbl.setAttribute('font-weight', '500');
        lbl.setAttribute('paint-order', 'stroke');
        lbl.setAttribute('stroke', 'rgba(9, 21, 34, 0.85)');
        lbl.setAttribute('stroke-width', (2.4 * invK).toFixed(2));
        lbl.textContent = result.country.capital;
        g.appendChild(lbl);

        this.fxLayer.appendChild(g);
      }
    }

    const clickXy = this.projection(result.clickLonLat);
    if (clickXy) {
      const tags: string[] = [];
      if (result.isBullseye) tags.push('BULLSEYE!');
      if (result.isLandlockedBridge) tags.push('BRIDGE +75');
      if (result.isOverdrive) tags.push('OVERDRIVE +25km');
      const label =
        tags.length > 0
          ? `+${result.pointsEarned} ${tags[0]}`
          : `+${result.pointsEarned}`;
      const color = result.isBullseye || result.isOverdrive
        ? '#F6E05E'
        : result.isLandlockedBridge
          ? '#F6AD55'
          : '#68D391';
      this.spawnFloatingText(clickXy, label, color);

      const ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('cx', clickXy[0].toFixed(2));
      ring.setAttribute('cy', clickXy[1].toFixed(2));
      ring.setAttribute('r', (4 * invK).toFixed(2));
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', result.isBullseye ? '#F6E05E' : '#68D391');
      ring.setAttribute('stroke-width', (1.8 * invK).toFixed(2));
      ring.setAttribute('pointer-events', 'none');
      this.fxLayer.appendChild(ring);

      const start = performance.now();
      const anim = (now: number) => {
        const p = Math.min(1, (now - start) / 420);
        ring.setAttribute('r', ((4 + 22 * p) * invK).toFixed(2));
        ring.setAttribute('stroke-opacity', (1 - p).toFixed(2));
        if (p < 1) requestAnimationFrame(anim);
        else ring.remove();
      };
      requestAnimationFrame(anim);
    }
  }

  public showMissFeedback(result: HitResult): void {
    const ns = 'http://www.w3.org/2000/svg';
    const invK = 1 / this.currentTransform.k;
    const fxGroup = document.createElementNS(ns, 'g');
    fxGroup.setAttribute('pointer-events', 'none');

    const targetPath = this.countryPathMap.get(result.country.isoNumeric);
    if (targetPath) {
      targetPath.classList.add('miss-target-flash');
      window.setTimeout(() => {
        targetPath.classList.remove('miss-target-flash');
      }, 920);
    }

    const microMarker = this.microstateMarkerMap.get(result.country.isoNumeric);
    if (microMarker) {
      microMarker.ring.classList.add('miss-target-flash');
      window.setTimeout(() => {
        microMarker.ring.classList.remove('miss-target-flash');
      }, 920);
    }

    const arcCoords = buildGreatCircleCoords(
      result.clickLonLat,
      result.nearestBorderPoint,
      36
    );
    const arcPathData = this.pathGen({
      type: 'LineString',
      coordinates: arcCoords,
    });

    if (arcPathData) {
      const arc = document.createElementNS(ns, 'path');
      arc.setAttribute('d', arcPathData);
      arc.setAttribute('fill', 'none');
      arc.setAttribute('stroke', '#FF5A5F');
      arc.setAttribute('stroke-width', (2.1 * invK).toFixed(2));
      arc.setAttribute('stroke-dasharray', `${(4 * invK).toFixed(2)} ${(4 * invK).toFixed(2)}`);
      arc.setAttribute('stroke-linecap', 'round');
      fxGroup.appendChild(arc);
    }

    const clickXy = this.projection(result.clickLonLat);
    if (clickXy) {
      const originDot = document.createElementNS(ns, 'circle');
      originDot.setAttribute('cx', clickXy[0].toFixed(2));
      originDot.setAttribute('cy', clickXy[1].toFixed(2));
      originDot.setAttribute('r', (3.5 * invK).toFixed(2));
      originDot.setAttribute('fill', '#FF5A5F');
      fxGroup.appendChild(originDot);

      const pulseRing = document.createElementNS(ns, 'circle');
      pulseRing.setAttribute('cx', clickXy[0].toFixed(2));
      pulseRing.setAttribute('cy', clickXy[1].toFixed(2));
      pulseRing.setAttribute('r', (7 * invK).toFixed(2));
      pulseRing.setAttribute('fill', 'none');
      pulseRing.setAttribute('stroke', '#FF5A5F');
      pulseRing.setAttribute('stroke-width', (1.5 * invK).toFixed(2));
      fxGroup.appendChild(pulseRing);

      this.spawnFloatingText(clickXy, `-${result.errorKm.toLocaleString()} km`, '#FF5A5F');
    }

    const targetXy = this.projection(result.nearestBorderPoint);
    if (targetXy) {
      const destDot = document.createElementNS(ns, 'circle');
      destDot.setAttribute('cx', targetXy[0].toFixed(2));
      destDot.setAttribute('cy', targetXy[1].toFixed(2));
      destDot.setAttribute('r', (4 * invK).toFixed(2));
      destDot.setAttribute('fill', '#F6E05E');
      destDot.setAttribute('stroke', '#091522');
      destDot.setAttribute('stroke-width', (1 * invK).toFixed(2));
      fxGroup.appendChild(destDot);

      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', (targetXy[0] + 6 * invK).toFixed(2));
      lbl.setAttribute('y', (targetXy[1] + 3 * invK).toFixed(2));
      lbl.setAttribute('fill', '#FDE68A');
      lbl.setAttribute('font-family', 'Inter, system-ui, sans-serif');
      lbl.setAttribute('font-size', (11 * invK).toFixed(2));
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('paint-order', 'stroke');
      lbl.setAttribute('stroke', 'rgba(9, 21, 34, 0.92)');
      lbl.setAttribute('stroke-width', (3 * invK).toFixed(2));
      lbl.textContent = result.country.name;
      fxGroup.appendChild(lbl);
    }

    this.fxLayer.appendChild(fxGroup);

    window.setTimeout(() => {
      fxGroup.remove();
    }, 1150);
  }

  public showTimeoutFeedback(country: CountryMeta, hpLoss: number): void {
    const targetPath = this.countryPathMap.get(country.isoNumeric);
    if (targetPath) {
      targetPath.classList.add('timeout-target-flash');
      window.setTimeout(() => {
        targetPath.classList.remove('timeout-target-flash');
      }, 1000);
    }

    const microMarker = this.microstateMarkerMap.get(country.isoNumeric);
    if (microMarker) {
      microMarker.ring.classList.add('timeout-target-flash');
      window.setTimeout(() => {
        microMarker.ring.classList.remove('timeout-target-flash');
      }, 1000);
    }

    const capXy = this.projection(country.capitalCoords);
    if (capXy) {
      this.spawnFloatingText(capXy, `${country.name} (-${hpLoss} km)`, '#ECC94B');
    }
  }

  private spawnFloatingText(
    mapXy: [number, number],
    text: string,
    color: string
  ): void {
    const ns = 'http://www.w3.org/2000/svg';
    const invK = 1 / this.currentTransform.k;
    const el = document.createElementNS(ns, 'text');
    el.setAttribute('x', mapXy[0].toFixed(2));
    el.setAttribute('y', (mapXy[1] - 10 * invK).toFixed(2));
    el.setAttribute('text-anchor', 'middle');
    el.setAttribute('fill', color);
    el.setAttribute('font-family', 'JetBrains Mono, Fira Code, monospace');
    el.setAttribute('font-size', (13 * invK).toFixed(2));
    el.setAttribute('font-weight', '700');
    el.setAttribute('paint-order', 'stroke');
    el.setAttribute('stroke', 'rgba(9, 21, 34, 0.92)');
    el.setAttribute('stroke-width', (3.2 * invK).toFixed(2));
    el.setAttribute('pointer-events', 'none');
    el.textContent = text;
    this.fxLayer.appendChild(el);

    const start = performance.now();
    const duration = 900;
    const startY = mapXy[1] - 10 * invK;
    const rise = 26 * invK;

    const anim = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 2);
      el.setAttribute('y', (startY - rise * eased).toFixed(2));
      el.setAttribute('opacity', (p > 0.65 ? (1 - p) / 0.35 : 1).toFixed(2));
      if (p < 1) requestAnimationFrame(anim);
      else el.remove();
    };
    requestAnimationFrame(anim);
  }

  private screenToMapPoint(clientX: number, clientY: number): [number, number] {
    const rect = this.svgEl.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const t = this.currentTransform;
    return [(sx - t.x) / t.k, (sy - t.y) / t.k];
  }

  private bindPointerEvents(): void {
    // Suppress browser context menu on the atlas so Right-Click ADS Loupe works cleanly
    this.svgEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    this.svgEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) {
        e.preventDefault();
        this.rightMouseDown = true;
        this.callbacks.onRightClickLoupeChange?.(true);
        return;
      }
      if (e.button !== 0) return;
      this.pointerDownPos = [e.clientX, e.clientY];
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 2 && this.rightMouseDown) {
        this.rightMouseDown = false;
        this.callbacks.onRightClickLoupeChange?.(false);
      }
    });

    window.addEventListener('blur', () => {
      if (this.rightMouseDown) {
        this.rightMouseDown = false;
        this.callbacks.onRightClickLoupeChange?.(false);
      }
    });

    this.svgEl.addEventListener('pointermove', (e) => {
      const rect = this.svgEl.getBoundingClientRect();
      this.cursorScreenPos = [e.clientX - rect.left, e.clientY - rect.top];

      if (this.lensMode !== 'off') {
        this.updateSniperLensPosition();
      }

      const mapPt = this.screenToMapPoint(e.clientX, e.clientY);
      const inv = this.projection.invert?.(mapPt);
      if (inv && Number.isFinite(inv[0]) && Number.isFinite(inv[1])) {
        this.callbacks.onMouseCoordinates([inv[0], inv[1]]);
      } else {
        this.callbacks.onMouseCoordinates(null);
      }
    });

    this.svgEl.addEventListener('pointerleave', () => {
      this.callbacks.onMouseCoordinates(null);
    });

    this.svgEl.addEventListener('pointerup', (e) => {
      if (e.button !== 0 || !this.pointerDownPos) return;
      const dist = Math.hypot(
        e.clientX - this.pointerDownPos[0],
        e.clientY - this.pointerDownPos[1]
      );
      this.pointerDownPos = null;
      if (dist > 6) return;

      const mapPt = this.screenToMapPoint(e.clientX, e.clientY);
      const inv = this.projection.invert?.(mapPt);
      if (!inv || !Number.isFinite(inv[0]) || !Number.isFinite(inv[1])) return;

      this.callbacks.onMapClick(
        [inv[0], inv[1]],
        mapPt,
        this.currentTransform.k,
        this.projection
      );
    });
  }
}
