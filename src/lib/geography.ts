/** Map shapes, joined to the dataset: countries by ISO numeric code, states by ISO 3166-2 code. */
import { geoArea, geoCentroid } from 'd3-geo';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-50m.json';
import brazilStates from '../data/brazilStates.json';
import type { TerritoryNode } from '../types/govAnalytics.ts';

type Shape = Feature<Polygon | MultiPolygon, { name?: string }>;

const topology = worldAtlas as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;

/** Every country except Antarctica. The atlas has no code for Kosovo, so it gets the dataset's one. */
export const countryShapes = (feature(topology, topology.objects.countries).features as Shape[])
  .filter(({ id }) => id !== '010')
  .map((shape) => (shape.properties.name === 'Kosovo' ? { ...shape, id: '383' } : shape));

/** State shapes by country. Add an entry here when a country gets subnational data. */
export const stateShapes: Record<string, Shape[]> = {
  BRA: (brazilStates as unknown as FeatureCollection<Polygon | MultiPolygon, object>).features,
};

/** The largest landmass, so that France means Europe and not the midpoint with French Guiana. */
function mainland({ geometry }: Shape): Polygon {
  if (geometry.type === 'Polygon') return geometry;
  const parts = geometry.coordinates.map((coordinates): Polygon => ({ type: 'Polygon', coordinates }));
  return parts.reduce((largest, part) => (geoArea(part) > geoArea(largest) ? part : largest));
}

export interface Place {
  center: [number, number];
  /** Missing for Tuvalu, which is too small for the atlas. */
  mainland?: Polygon;
}

const places = new Map<string, Place>([['798', { center: [179.2, -8.52] }]]);
for (const shape of [...countryShapes, ...Object.values(stateShapes).flat()]) {
  const code = String(shape.id);
  // Some territories reuse their country's code; the country itself is the larger shape.
  const main = mainland(shape);
  const known = places.get(code)?.mainland;
  if (shape.id && (!known || geoArea(main) > geoArea(known))) {
    places.set(code, { center: geoCentroid(main), mainland: main });
  }
}

export const shapeId = (node: TerritoryNode) => (node.level === 'country' ? node.isoNumeric : node.id);
export const placeOf = (node: TerritoryNode) => places.get(shapeId(node));
