// Store times past midnight on the previous evening's clock.
export function household(key:number) {
  const seed = (key % 997 + 1) / 998;
  const variation = (seed * 13.7) % 1;
  return {seed, wake:5.6+variation*3.1, bed:21.25+seed*3.65};
}
export function eveningHour(hour:number) {
  return hour<4 ? hour+24 : hour;
}
export function awake(home:ReturnType<typeof household>,hour:number) {
  const t=eveningHour(hour);
  return t>=home.wake && t<home.bed;
}
