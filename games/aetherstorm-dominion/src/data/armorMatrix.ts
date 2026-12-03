import type { ArmorClass, CoverType, WeaponType } from './types';

/**
 * Dawn of War-style Armor vs Weapon effectiveness table.
 * First value = HP damage multiplier, Second value = Morale damage multiplier.
 */
export const ARMOR_MATRIX: Record<
  WeaponType,
  Record<ArmorClass, { hp: number; morale: number }>
> = {
  Kinetic: {
    InfantryLight: { hp: 1.0, morale: 1.0 },
    InfantryHeavy: { hp: 0.65, morale: 0.75 },
    Commander: { hp: 0.55, morale: 0.4 },
    VehicleLight: { hp: 0.25, morale: 0.0 },
    VehicleHeavyBuilding: { hp: 0.1, morale: 0.0 },
  },
  Plasma: {
    InfantryLight: { hp: 0.85, morale: 0.9 },
    InfantryHeavy: { hp: 1.45, morale: 1.15 },
    Commander: { hp: 1.1, morale: 0.65 },
    VehicleLight: { hp: 0.7, morale: 0.0 },
    VehicleHeavyBuilding: { hp: 0.45, morale: 0.0 },
  },
  AntiArmor: {
    InfantryLight: { hp: 0.45, morale: 1.2 },
    InfantryHeavy: { hp: 0.75, morale: 1.1 },
    Commander: { hp: 0.85, morale: 0.7 },
    VehicleLight: { hp: 1.55, morale: 0.0 },
    VehicleHeavyBuilding: { hp: 1.4, morale: 0.0 },
  },
  FlamerMorale: {
    InfantryLight: { hp: 1.25, morale: 2.4 },
    InfantryHeavy: { hp: 0.9, morale: 1.85 },
    Commander: { hp: 0.7, morale: 1.2 },
    VehicleLight: { hp: 0.35, morale: 0.0 },
    VehicleHeavyBuilding: { hp: 0.5, morale: 0.0 },
  },
  Melee: {
    InfantryLight: { hp: 1.35, morale: 1.4 },
    InfantryHeavy: { hp: 1.15, morale: 1.25 },
    Commander: { hp: 1.05, morale: 0.85 },
    VehicleLight: { hp: 0.8, morale: 0.0 },
    VehicleHeavyBuilding: { hp: 0.65, morale: 0.0 },
  },
};

export const COVER_MODIFIERS: Record<
  CoverType,
  { rangedDamageMult: number; moraleLossMult: number; speedMult: number }
> = {
  none: { rangedDamageMult: 1.0, moraleLossMult: 1.0, speedMult: 1.0 },
  light: { rangedDamageMult: 0.75, moraleLossMult: 0.8, speedMult: 0.95 },
  heavy: { rangedDamageMult: 0.5, moraleLossMult: 0.65, speedMult: 0.85 },
  negative: { rangedDamageMult: 1.25, moraleLossMult: 1.3, speedMult: 0.78 },
};
