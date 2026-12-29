import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('ml', 'Milliliter', 'ml', 0.001, 'Metric'),
  factor('l', 'Liter', 'L', 1, 'Metric'),
  factor('m3', 'Cubic Meter', 'm³', 1000, 'Metric'),
  factor('tsp', 'US Teaspoon', 'tsp', 0.00492892159375, 'US Customary'),
  factor('tbsp', 'US Tablespoon', 'tbsp', 0.01478676478125, 'US Customary'),
  factor('cup', 'US Cup', 'cup', 0.2365882365, 'US Customary'),
  factor('gal', 'US Gallon', 'gal', 3.785411784, 'US Customary'),
];

export default function VolumeConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="l" defaultTo="gal" defaultValue="1" />;
}
