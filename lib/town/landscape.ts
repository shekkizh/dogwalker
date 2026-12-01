const art = [
  'riverbend',
  'windmill-valley',
  'coastal-harbor',
  'heather-railway',
] as const;

export function terrainArt(terrain: number) {
  return art[terrain] ?? art[0];
}
