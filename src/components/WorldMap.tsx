import { geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Graticule,
  Marker,
  ZoomableGroup,
  useZoomPanContext,
} from 'react-simple-maps';
import { adoptionAt, type Simulation } from '../engine/govSimulation.ts';
import { NO_DATA_COLOR, riskColor } from '../lib/colors.ts';
import { countryShapes, placeOf, shapeId, stateShapes } from '../lib/geography.ts';
import { clamp } from '../lib/math.ts';
import type { SectorFilter, TerritoryNode } from '../types/govAnalytics.ts';
import MapTooltip, { type TooltipTarget } from './MapTooltip.tsx';

export interface MapFocus {
  /** Null returns to the world view. */
  node: TerritoryNode | null;
  /** False keeps the current zoom and only recenters. */
  zoomIn: boolean;
}

interface Props {
  /** Countries, plus the states of the country in scope. */
  simulations: Simulation[];
  /** Country drawn as states. */
  scopeId: string | null;
  filter: SectorFilter;
  year: number;
  selectedId: string | null;
  focus: MapFocus | null;
  onSelect: (id: string) => void;
}

interface View {
  center: [number, number];
  zoom: number;
}

const MAX_ZOOM = 24;
/** Search always zooms in at least this much; the pan margin below lets any country be centered from here. */
const MIN_FOCUS_ZOOM = 2;
const FLIGHT_MS = 700;
const MARGIN = 12;
/** Room for the scope selector and search bar. */
const TOP_MARGIN = 64;
/** Countries drawn smaller than this many pixels also get a dot, so they can be seen and clicked. */
const DOT_BELOW_PX = 7;

export default function WorldMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width && height) setSize({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className="h-full w-full">
      {size && <SizedMap {...props} {...size} />}
    </div>
  );
}

function SizedMap({
  simulations,
  scopeId,
  filter,
  year,
  selectedId,
  focus,
  onSelect,
  width,
  height,
}: Props & { width: number; height: number }) {
  const [tooltip, setTooltip] = useState<TooltipTarget | null>(null);
  const [smoothWheel, setSmoothWheel] = useState(false);

  const projection = useMemo(
    () =>
      geoNaturalEarth1().fitExtent(
        [
          [MARGIN, TOP_MARGIN],
          [width - MARGIN, height - MARGIN],
        ],
        { type: 'FeatureCollection', features: countryShapes },
      ),
    [width, height],
  );
  const middle = useMemo(() => projection.invert!([width / 2, height / 2])!, [projection, width, height]);

  const [view, setView] = useState<View>({ center: middle, zoom: 1 });
  const latest = useRef({ view, projection, middle, width, height });
  latest.current = { view, projection, middle, width, height };

  // At world view, stay centered when the container changes size.
  useEffect(() => {
    setView((current) => (current.zoom === 1 ? { center: middle, zoom: 1 } : current));
  }, [middle]);

  const flight = useRef(0);
  const stopFlight = useCallback(() => cancelAnimationFrame(flight.current), []);
  const flyTo = useCallback(
    (target: View) => {
      stopFlight();
      setSmoothWheel(false);
      const from = latest.current.view;
      const start = performance.now();
      const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : FLIGHT_MS;
      const step = (now: number) => {
        const t = duration ? clamp((now - start) / duration, 0, 1) : 1;
        if (t === 1) return setView(target);
        const eased = t * t * (3 - 2 * t);
        const mix = (a: number, b: number) => a + (b - a) * eased;
        setView({
          center: [mix(from.center[0], target.center[0]), mix(from.center[1], target.center[1])],
          zoom: Math.exp(mix(Math.log(from.zoom), Math.log(target.zoom))),
        });
        flight.current = requestAnimationFrame(step);
      };
      flight.current = requestAnimationFrame(step);
    },
    [stopFlight],
  );
  useEffect(() => stopFlight, [stopFlight]);

  useEffect(() => {
    if (!focus) return;
    if (!focus.node) return flyTo({ center: latest.current.middle, zoom: 1 });
    const place = placeOf(focus.node);
    if (!place) return;
    const current = latest.current;
    if (focus.zoomIn) {
      const extent = place.mainland ? extentOf(place.mainland, current.projection) : [0, 0];
      const fit = 0.5 / Math.max(extent[0]! / current.width, extent[1]! / current.height);
      flyTo({ center: place.center, zoom: clamp(fit, MIN_FOCUS_ZOOM, MAX_ZOOM / 2) });
    } else if (current.view.zoom >= MIN_FOCUS_ZOOM) {
      // The drawer narrows the map, so keep the clicked country in sight.
      flyTo({ center: place.center, zoom: current.view.zoom });
    }
  }, [focus, flyTo]);

  const zoomBy = (factor: number) => {
    const zoom = clamp(view.zoom * factor, 1, MAX_ZOOM);
    flyTo({ center: zoom === 1 ? middle : view.center, zoom });
  };

  // Memoized so that hovering, panning and zooming never redraw the shapes.
  const layers = useMemo(() => {
    const byShape = new Map(simulations.map((item) => [shapeId(item.node), item]));
    const states = (scopeId && stateShapes[scopeId]) || [];
    const shapes = [...countryShapes, ...states];
    const interaction = (name: string, item?: Simulation) => ({
      'data-id': item?.node.id,
      'data-selected': item && item.node.id === selectedId ? true : undefined,
      fill: item ? riskColor(adoptionAt([item], filter, year)) : NO_DATA_COLOR,
      onMouseMove: ({ clientX, clientY }: React.MouseEvent) =>
        setTooltip({ name, simulation: item, x: clientX, y: clientY }),
      onMouseLeave: () => setTooltip(null),
      onClick: item && (() => onSelect(item.node.id)),
    });
    const tiny = simulations.flatMap((item) => {
      const place = placeOf(item.node);
      if (!place) return [];
      const pixels = place.mainland ? Math.max(...extentOf(place.mainland, projection)) : 0;
      // Small states sit inside their country, which is only shown zoomed in.
      return item.node.level === 'country' && pixels < DOT_BELOW_PX ? [{ item, pixels, center: place.center }] : [];
    });
    return (
      <>
        <Graticule stroke="#18181b" strokeWidth={0.5} vectorEffect="non-scaling-stroke" step={[20, 20]} />
        <Geographies geography={shapes}>
          {({ geographies }) =>
            geographies
              .map((geo) => ({ geo, item: byShape.get(String(geo.id)) }))
              // The country drawn as states is hidden, or its outline would show through.
              .filter(({ item }) => !(states.length && item?.node.id === scopeId))
              // The selected place goes last, so neighbors do not cover its outline.
              .sort((a, b) => Number(a.item?.node.id === selectedId) - Number(b.item?.node.id === selectedId))
              .map(({ geo, item }) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  className="country"
                  {...interaction(item?.node.name ?? String(geo.properties?.name), item)}
                />
              ))
          }
        </Geographies>
        {tiny.map(({ item, pixels, center }) => (
          <Marker key={item.node.id} coordinates={center}>
            <Dot pixels={pixels} {...interaction(item.node.name, item)} />
          </Marker>
        ))}
      </>
    );
  }, [simulations, scopeId, filter, year, selectedId, projection, onSelect]);

  return (
    <div className="h-full w-full" data-smooth-wheel={smoothWheel || undefined}>
      {/* Overflow stays visible so a zoomed map continues behind the panels instead of being cut at their edge. */}
      <ComposableMap
        width={width}
        height={height}
        projection={projection}
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="World map colored by projected AI adoption. Use the search box to open a place."
      >
        <ZoomableGroup
          center={view.center}
          zoom={view.zoom}
          maxZoom={MAX_ZOOM}
          translateExtent={[
            [-width / 4, -height / 4],
            [width * 1.25, height * 1.25],
          ]}
          className="cursor-grab active:cursor-grabbing"
          onMoveStart={(_, event) => {
            stopFlight();
            setTooltip(null);
            setSmoothWheel(event.sourceEvent?.type === 'wheel');
          }}
          onMoveEnd={({ coordinates, zoom }) => {
            if (coordinates && zoom) setView({ center: coordinates, zoom });
          }}
        >
          {layers}
        </ZoomableGroup>
      </ComposableMap>

      <div className="absolute right-4 bottom-4 flex flex-col overflow-hidden rounded-md border border-line bg-panel">
        {[
          { label: 'Zoom in', Icon: Plus, action: () => zoomBy(1.8) },
          { label: 'Zoom out', Icon: Minus, action: () => zoomBy(1 / 1.8) },
          { label: 'Reset view', Icon: RotateCcw, action: () => flyTo({ center: middle, zoom: 1 }) },
        ].map(({ label, Icon, action }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            onClick={action}
            className="p-2.5 text-zinc-300 -outline-offset-2 hover:bg-zinc-800"
          >
            <Icon className="size-4" />
          </button>
        ))}
      </div>

      {tooltip && <MapTooltip target={tooltip} filter={filter} year={year} />}
    </div>
  );
}

function extentOf(shape: GeoJSON.Polygon, projection: GeoProjection): [number, number] {
  const [[left, top], [right, bottom]] = geoPath(projection).bounds(shape);
  return [right - left, bottom - top];
}

/** Constant size on screen; disappears once the country itself is big enough to click. */
function Dot({ pixels, ...props }: { pixels: number } & React.SVGProps<SVGCircleElement>) {
  const { k } = useZoomPanContext();
  if (pixels * k > DOT_BELOW_PX * 2) return null;
  return (
    <>
      <circle {...props} r={3.5 / k} className="country" />
      {/* Larger invisible target around the dot. */}
      <circle {...props} r={8 / k} className="country country-target" fill="transparent" data-selected={undefined} />
    </>
  );
}
