import { useCallback, useEffect, useRef } from "react";
import { Alert, AppState, type AppStateStatus } from "react-native";
import { router } from "expo-router";
import { ALBUM_NAME, checkForNewAssets } from "@/lib/albumWatcher";
import { setPendingAlbumAssets } from "@/lib/albumQueue";

export function useAlbumWatcher(enabled: boolean) {
  const appState = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) ?? "active");
  const checking = useRef(false);

  const runCheck = useCallback(async () => {
    if (!enabled || checking.current) return;
    checking.current = true;
    try {
      const newAssets = await checkForNewAssets();
      if (newAssets.length === 0) return;
      Alert.alert(
        "Novo material no álbum",
        `Encontramos ${newAssets.length} item(ns) novo(s) no álbum "${ALBUM_NAME}". Deseja adicionar à fila agora?`,
        [
          { text: "Agora não", style: "cancel" },
          {
            text: "Adicionar",
            onPress: () => {
              setPendingAlbumAssets(newAssets);
              router.push("/album-novos");
            },
          },
        ],
      );
    } catch {
      // checagem do álbum é best-effort - falha aqui não deve incomodar o usuário
    } finally {
      checking.current = false;
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    runCheck();
    const subscription = AppState.addEventListener("change", (next) => {
      if (appState.current.match(/inactive|background/) && next === "active") {
        runCheck();
      }
      appState.current = next;
    });
    return () => subscription.remove();
  }, [enabled, runCheck]);
}
