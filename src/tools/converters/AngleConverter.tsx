import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, f: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * f,
  fromBase: (b) => b / f,
});

const UNITS: UnitSpec[] = [
  factor('deg', 'Degree', '°', 1, 'Standard'),
  factor('rad', 'Radian', 'rad', 180 / Math.PI, 'SI'),
  factor('grad', 'Gradian', 'grad', 0.9, 'Metric'),
  factor('arcmin', 'Arcminute', '′', 1 / 60, 'Astronomy'),
  factor('arcsec', 'Arcsecond', '″', 1 / 3600, 'Astronomy'),
];

export default function AngleConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="deg" defaultTo="rad" defaultValue="180" />;
}
