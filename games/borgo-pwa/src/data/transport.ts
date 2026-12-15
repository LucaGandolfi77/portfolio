export const transportIds = ['scooter60','moped80','motocarro','bus','taxi','van','garbage','tractor','roadbike','tandem','skateboard','kick'] as const;
export type TransportId = typeof transportIds[number];
export type Accessory = 'none' | 'rack' | 'sport';
export type RadioStation = 'borgo' | 'jazz' | 'night';
export interface GarageStyle { color: number; accessory: Accessory; radio: RadioStation }
export const accessories: Accessory[] = ['none','rack','sport'];
export const stations: RadioStation[] = ['borgo','jazz','night'];
export const palette = [0xc65136,0x457a88,0xe3bd64,0x718054,0xe3d7bd,0x554967,0x363f49];
export const transportCatalog: Record<TransportId, { kind: 'car'|'bike'; radius: number; speed: number; acceleration: number; wheel: number; eye: [number,number,number] }> = {
  scooter60:{kind:'bike',radius:.65,speed:10,acceleration:4.5,wheel:.24,eye:[0,1.48,.2]},
  moped80:{kind:'bike',radius:.65,speed:11,acceleration:5,wheel:.28,eye:[0,1.48,.2]},
  motocarro:{kind:'car',radius:1.35,speed:8,acceleration:3,wheel:.31,eye:[0,1.65,.45]},
  bus:{kind:'car',radius:2.5,speed:11,acceleration:2.4,wheel:.47,eye:[-.68,2.25,2.7]},
  taxi:{kind:'car',radius:1.2,speed:15,acceleration:6,wheel:.34,eye:[-.42,1.35,.3]},
  van:{kind:'car',radius:1.6,speed:12,acceleration:4,wheel:.38,eye:[-.42,1.7,.85]},
  garbage:{kind:'car',radius:2.2,speed:9,acceleration:2.8,wheel:.48,eye:[-.5,2.05,1.8]},
  tractor:{kind:'car',radius:1.5,speed:7,acceleration:2.5,wheel:.58,eye:[0,2.05,.2]},
  roadbike:{kind:'bike',radius:.5,speed:9.5,acceleration:4.8,wheel:.34,eye:[0,1.5,.25]},
  tandem:{kind:'bike',radius:.7,speed:8,acceleration:3.8,wheel:.34,eye:[0,1.5,.55]},
  skateboard:{kind:'bike',radius:.45,speed:6,acceleration:3,wheel:.065,eye:[0,1.65,0]},
  kick:{kind:'bike',radius:.48,speed:7,acceleration:3.6,wheel:.13,eye:[0,1.6,.15]}
};
export function readGarage(raw: unknown): Record<string,GarageStyle> {
  const out: Record<string,GarageStyle> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, value] of Object.entries(raw)) {
    if (!/^(transport|car|bike)-[a-z0-9-]+$/.test(id) || !value || typeof value !== 'object') continue;
    const s = value as Partial<GarageStyle>;
    if (typeof s.color !== 'number' || !Number.isInteger(s.color) || s.color < 0 || s.color > 0xffffff) continue;
    out[id] = {color:s.color, accessory:accessories.find(a=>a===s.accessory)??'none',radio:stations.find(a=>a===s.radio)??'borgo'};
  }
  return out;
}
