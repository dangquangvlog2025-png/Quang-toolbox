import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('uv', 'Microvolt', 'µV', 1e-6, 'SI'),
  factor('mv', 'Millivolt', 'mV', 1e-3, 'SI'),
  factor('v', 'Volt', 'V', 1, 'SI'),
  factor('kv', 'Kilovolt', 'kV', 1000, 'SI'),
];

export default function VoltageConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="v" defaultTo="mv" defaultValue="5" />;
}
