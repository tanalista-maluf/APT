import type * as MediaLibrary from "expo-media-library/legacy";

let pendingAssets: MediaLibrary.Asset[] = [];

export function setPendingAlbumAssets(assets: MediaLibrary.Asset[]) {
  pendingAssets = assets;
}

export function takePendingAlbumAssets(): MediaLibrary.Asset[] {
  const assets = pendingAssets;
  pendingAssets = [];
  return assets;
}
