import { UnitConverterBase, type UnitSpec } from './UnitConverterBase';

const UNITS: UnitSpec[] = [
  { id: 'c', label: 'Celsius', symbol: '°C', group: 'Metric', toBase: (v) => v, fromBase: (b) => b },
  { id: 'f', label: 'Fahrenheit', symbol: '°F', group: 'Imperial', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (b) => (b * 9) / 5 + 32 },
  { id: 'k', label: 'Kelvin', symbol: 'K', group: 'SI', toBase: (v) => v - 273.15, fromBase: (b) => b + 273.15 },
];

export default function TemperatureConverter() {
  return (
    <UnitConverterBase
      units={UNITS}
      defaultFrom="c"
      defaultTo="f"
      defaultValue="25"
      warningCheck={(unitId, val) => {
        if ((unitId === 'c' && val < -273.15) || (unitId === 'f' && val < -459.67) || (unitId === 'k' && val < 0)) {
          return 'Note: This temperature is below absolute zero (0 K / −273.15 °C).';
        }
        return null;
      }}
    />
  );
}
