import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('ms', 'Meters per second', 'm/s', 1, 'SI'),
  factor('kmh', 'Kilometers per hour', 'km/h', 1000 / 3600, 'Metric'),
  factor('mph', 'Miles per hour', 'mph', 1609.344 / 3600, 'Imperial'),
  factor('kn', 'Knot', 'kn', 1852 / 3600, 'Marine / Air'),
  factor('fts', 'Feet per second', 'ft/s', 0.3048, 'Imperial'),
];

export default function SpeedConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="kmh" defaultTo="mph" defaultValue="100" />;
}
