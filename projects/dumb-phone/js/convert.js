/**
 * convert.js — unit converter for DUMB//PHONE (pure, testable).
 *
 * Length and weight use a base unit; temperature uses Celsius as its base.
 */

export const CONVERT_CATEGORIES = [
  {
    id: 'length',
    name: 'Length',
    units: [
      { id: 'mm', name: 'Millimetres', factor: 0.001 },
      { id: 'cm', name: 'Centimetres', factor: 0.01 },
      { id: 'm', name: 'Metres', factor: 1 },
      { id: 'km', name: 'Kilometres', factor: 1000 },
      { id: 'in', name: 'Inches', factor: 0.0254 },
      { id: 'ft', name: 'Feet', factor: 0.3048 },
      { id: 'mi', name: 'Miles', factor: 1609.344 }
    ]
  },
  {
    id: 'weight',
    name: 'Weight',
    units: [
      { id: 'g', name: 'Grams', factor: 1 },
      { id: 'kg', name: 'Kilograms', factor: 1000 },
      { id: 'oz', name: 'Ounces', factor: 28.349523125 },
      { id: 'lb', name: 'Pounds', factor: 453.59237 }
    ]
  },
  {
    id: 'temperature',
    name: 'Temp',
    units: [
      { id: 'C', name: 'Celsius', factor: 1 },
      { id: 'F', name: 'Fahrenheit', factor: 1 },
      { id: 'K', name: 'Kelvin', factor: 1 }
    ]
  }
];

export function findCategory(id) {
  return CONVERT_CATEGORIES.find((category) => category.id === id) || CONVERT_CATEGORIES[0];
}

export function findUnit(category, id) {
  return category.units.find((unit) => unit.id === id) || category.units[0];
}

function toBase(categoryId, unitId, value) {
  if (categoryId === 'temperature') {
    if (unitId === 'F') return (value - 32) * (5 / 9);
    if (unitId === 'K') return value - 273.15;
    return value;
  }
  const category = findCategory(categoryId);
  return value * findUnit(category, unitId).factor;
}

function fromBase(categoryId, unitId, value) {
  if (categoryId === 'temperature') {
    if (unitId === 'F') return value * (9 / 5) + 32;
    if (unitId === 'K') return value + 273.15;
    return value;
  }
  const category = findCategory(categoryId);
  return value / findUnit(category, unitId).factor;
}

export function convertValue(categoryId, fromId, toId, value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return NaN;
  return fromBase(categoryId, toId, toBase(categoryId, fromId, number));
}

export function formatConversion(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const absolute = Math.abs(number);
  if (absolute >= 1e9 || (absolute > 0 && absolute < 0.001)) {
    return number.toExponential(3).replace('e+', 'e');
  }
  return String(Number(number.toFixed(4)));
}

/** Cycle helper used by the LCD UI. */
export function cycleIndex(index, length, step = 1) {
  if (!length) return 0;
  return ((Number(index) || 0) + step + length * 10) % length;
}
