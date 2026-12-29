import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('mm2', 'Square Millimeter', 'mm²', 1e-6, 'Metric'),
  factor('cm2', 'Square Centimeter', 'cm²', 1e-4, 'Metric'),
  factor('m2', 'Square Meter', 'm²', 1, 'Metric'),
  factor('km2', 'Square Kilometer', 'km²', 1e6, 'Metric'),
  factor('ha', 'Hectare', 'ha', 10000, 'Metric'),
  factor('ac', 'Acre', 'ac', 4046.8564224, 'Imperial'),
  factor('ft2', 'Square Foot', 'ft²', 0.09290304, 'Imperial'),
];

export default function AreaConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="m2" defaultTo="ft2" defaultValue="100" />;
}
