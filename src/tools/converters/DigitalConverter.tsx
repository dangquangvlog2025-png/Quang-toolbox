import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const factor = (id: string, label: string, symbol: string, bytes: number, group: string): UnitSpec => ({
  id, label, symbol, group,
  toBase: (v) => v * bytes,
  fromBase: (b) => b / bytes,
});

const UNITS: UnitSpec[] = [
  factor('bit', 'Bit', 'b', 0.125, 'Base'),
  factor('byte', 'Byte', 'B', 1, 'Base'),
  factor('kb', 'Kilobyte (decimal)', 'KB', 1e3, 'Decimal (SI, 1000)'),
  factor('mb', 'Megabyte (decimal)', 'MB', 1e6, 'Decimal (SI, 1000)'),
  factor('gb', 'Gigabyte (decimal)', 'GB', 1e9, 'Decimal (SI, 1000)'),
  factor('tb', 'Terabyte (decimal)', 'TB', 1e12, 'Decimal (SI, 1000)'),
  factor('pb', 'Petabyte (decimal)', 'PB', 1e15, 'Decimal (SI, 1000)'),
  factor('kib', 'Kibibyte (binary)', 'KiB', 1024, 'Binary (IEC, 1024)'),
  factor('mib', 'Mebibyte (binary)', 'MiB', 1024 ** 2, 'Binary (IEC, 1024)'),
  factor('gib', 'Gibibyte (binary)', 'GiB', 1024 ** 3, 'Binary (IEC, 1024)'),
  factor('tib', 'Tebibyte (binary)', 'TiB', 1024 ** 4, 'Binary (IEC, 1024)'),
];

export default function DigitalConverter() {
  return <UnitConverterBase units={UNITS} defaultFrom="gb" defaultTo="gib" defaultValue="100" />;
}
