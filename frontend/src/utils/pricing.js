export function getRoomPrice(sharing, type) {
  if (sharing === 2 && type === 'AC') return 130000;
  if (sharing === 2 && type === 'Non-AC') return 100000;
  if (sharing === 4 && type === 'AC') return 80000;
  if (sharing === 4 && type === 'Non-AC') return 50000;
  return 0; // Fallback
}
