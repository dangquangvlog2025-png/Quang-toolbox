import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('ms', 'Millisecond', 'ms', 0.001, 'SI'),
  factor('s', 'Second', 's', 1, 'SI'),
  factor('min', 'Minute', 'min', 60, 'Calendar'),
  factor('hr', 'Hour', 'hr', 3600, 'Calendar'),
  factor('day', 'Day', 'day', 86400, 'Calendar'),
  factor('wk', 'Week', 'wk', 604800, 'Calendar'),
  factor('yr', 'Year (365 days)', 'yr', 31536000, 'Calendar'),
];

export default function TimeConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="hr" defaultTo="s" defaultValue="1" />;
}
