import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('mm', 'Millimeter', 'mm', 0.001, 'Metric'),
  factor('cm', 'Centimeter', 'cm', 0.01, 'Metric'),
  factor('m', 'Meter', 'm', 1, 'Metric'),
  factor('km', 'Kilometer', 'km', 1000, 'Metric'),
  factor('in', 'Inch', 'in', 0.0254, 'Imperial'),
  factor('ft', 'Foot', 'ft', 0.3048, 'Imperial'),
  factor('yd', 'Yard', 'yd', 0.9144, 'Imperial'),
  factor('mi', 'Mile', 'mi', 1609.344, 'Imperial'),
];

export default function LengthConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="m" defaultTo="ft" defaultValue="10" />;
}
