import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('mg', 'Milligram', 'mg', 0.001, 'Metric'),
  factor('g', 'Gram', 'g', 1, 'Metric'),
  factor('kg', 'Kilogram', 'kg', 1000, 'Metric'),
  factor('t', 'Metric Tonne', 't', 1e6, 'Metric'),
  factor('oz', 'Ounce', 'oz', 28.349523125, 'Imperial'),
  factor('lb', 'Pound', 'lb', 453.59237, 'Imperial'),
  factor('st', 'Stone', 'st', 6350.29318, 'Imperial'),
];

export default function MassConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="kg" defaultTo="lb" defaultValue="5" />;
}
