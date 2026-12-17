import AsyncStorage from "@react-native-async-storage/async-storage";
import * as MediaLibrary from "expo-media-library/legacy";

export const ALBUM_NAME = "AutoPost Tabajara";

const SEEN_IDS_KEY = "autopost:albumSeenAssetIds";
const INITIALIZED_KEY = "autopost:albumInitialized";
const MAX_SEEN_IDS = 2000;
const MAX_ASSETS_PER_CHECK = 200;

async function getSeenIds(): Promise<Set<string>> {
  const raw = await AsyncStorage.getItem(SEEN_IDS_KEY);
  return new Set<string>(raw ? JSON.parse(raw) : []);
}

async function saveSeenIds(ids: Set<string>) {
  const trimmed = Array.from(ids).slice(-MAX_SEEN_IDS);
  await AsyncStorage.setItem(SEEN_IDS_KEY, JSON.stringify(trimmed));
}

export async function markAssetsSeen(assets: MediaLibrary.Asset[]) {
  const seen = await getSeenIds();
  for (const asset of assets) seen.add(asset.id);
  await saveSeenIds(seen);
}

export async function ensureAlbumPermission(): Promise<boolean> {
  const current = await MediaLibrary.getPermissionsAsync();
  if (current.status === "granted") return true;
  if (!current.canAskAgain) return false;
  const requested = await MediaLibrary.requestPermissionsAsync();
  return requested.status === "granted";
}

export async function ensureAlbum(): Promise<MediaLibrary.Album | null> {
  try {
    const existing = await MediaLibrary.getAlbumAsync(ALBUM_NAME);
    if (existing) return existing;
  } catch {
    // segue pra tentar criar
  }
  try {
    return await MediaLibrary.createAlbumAsync(ALBUM_NAME);
  } catch {
    return null;
  }
}

async function listAlbumAssets(album: MediaLibrary.Album): Promise<MediaLibrary.Asset[]> {
  const page = await MediaLibrary.getAssetsAsync({
    album,
    mediaType: [MediaLibrary.MediaType.photo, MediaLibrary.MediaType.video],
    sortBy: [[MediaLibrary.SortBy.creationTime, false]],
    first: MAX_ASSETS_PER_CHECK,
  });
  return page.assets;
}

/**
 * Retorna os itens novos do álbum desde a última checagem. Na primeiríssima
 * checagem (app recém-instalado, ou álbum recém-criado), não trata nada como
 * "novo" — só estabelece a base e marca tudo como visto, pra não inundar o
 * usuário com fotos antigas que já estavam no álbum.
 */
export async function checkForNewAssets(): Promise<MediaLibrary.Asset[]> {
  const granted = await ensureAlbumPermission();
  if (!granted) return [];

  const album = await ensureAlbum();
  if (!album) return [];

  const assets = await listAlbumAssets(album);

  const initialized = await AsyncStorage.getItem(INITIALIZED_KEY);
  if (!initialized) {
    await markAssetsSeen(assets);
    await AsyncStorage.setItem(INITIALIZED_KEY, "1");
    return [];
  }

  const seen = await getSeenIds();
  const newAssets = assets.filter((a) => !seen.has(a.id));
  if (newAssets.length > 0) {
    await markAssetsSeen(newAssets);
  }
  return newAssets;
}
