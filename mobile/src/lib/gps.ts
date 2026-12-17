/**
 * O expo-image-picker reencoda a foto ao aplicar `quality` (perde o EXIF
 * original, inclusive GPS). O campo `exif` separado do asset (pedido via
 * `exif: true` no picker) é lido direto do arquivo original antes da
 * reencodagem, então é a única fonte confiável de GPS numa foto escolhida
 * na galeria/câmera. Chaves conferidas no código nativo do expo-image-picker:
 * `GPSLatitude`/`GPSLongitude` já vêm em graus decimais (sem sinal); o sinal
 * é dado por `GPSLatitudeRef`/`GPSLongitudeRef` ("S"/"W" = negativo).
 */
export function extractGpsFromExif(
  exif: Record<string, unknown> | null | undefined,
): { latitude: number; longitude: number } | null {
  if (!exif) return null;
  const lat = exif.GPSLatitude;
  const lon = exif.GPSLongitude;
  if (typeof lat !== "number" || typeof lon !== "number") return null;

  const latRef = exif.GPSLatitudeRef;
  const lonRef = exif.GPSLongitudeRef;
  return {
    latitude: latRef === "S" ? -lat : lat,
    longitude: lonRef === "W" ? -lon : lon,
  };
}
