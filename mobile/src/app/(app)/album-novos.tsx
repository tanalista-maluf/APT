import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as VideoThumbnails from "expo-video-thumbnails";
import type * as MediaLibrary from "expo-media-library/legacy";
import { getAssetInfoAsync } from "expo-media-library/legacy";
import { Ionicons } from "@expo/vector-icons";
import { api, ApiError, type Exif } from "@/lib/api";
import { useAccounts } from "@/lib/accounts";
import { colors } from "@/lib/theme";
import { takePendingAlbumAssets } from "@/lib/albumQueue";
import { parseTaggedAccounts } from "@/lib/text";
import Field from "@/components/Field";

type Destination = "feed" | "story" | "both";
type MediaKind = "photo" | "video";

type ItemState = {
  asset: MediaLibrary.Asset;
  loaded: boolean;
  loading: boolean;
  error: string | null;
  mediaKind: MediaKind;
  previewUri: string | null;
  photoBase64: string | null;
  videoBase64: string | null;
  exif: Exif | null;
  contentType: string;
  destination: Destination;
  caption: string;
  hashtagsText: string;
  location: string;
  taggedText: string;
};

function initialItem(asset: MediaLibrary.Asset): ItemState {
  return {
    asset,
    loaded: false,
    loading: false,
    error: null,
    mediaKind: asset.mediaType === "video" ? "video" : "photo",
    previewUri: null,
    photoBase64: null,
    videoBase64: null,
    exif: null,
    contentType: "",
    destination: "feed",
    caption: "",
    hashtagsText: "",
    location: "",
    taggedText: "",
  };
}

export default function AlbumNovos() {
  const { selectedAccount } = useAccounts();
  const [items, setItems] = useState<ItemState[]>(() => takePendingAlbumAssets().map(initialItem));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [generatingCaption, setGeneratingCaption] = useState(false);
  const [generatingHashtags, setGeneratingHashtags] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (items.length === 0) {
      router.back();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = items[currentIndex];

  useEffect(() => {
    if (!current || current.loaded || current.loading) return;
    loadItem(currentIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, items.length]);

  function updateItem(index: number, patch: Partial<ItemState>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  async function loadItem(index: number) {
    const item = items[index];
    if (!item) return;
    updateItem(index, { loading: true, error: null });
    try {
      const info = await getAssetInfoAsync(item.asset);
      const localUri = info.localUri ?? item.asset.uri;

      if (item.mediaKind === "video") {
        const base64 = await FileSystem.readAsStringAsync(localUri, { encoding: "base64" });
        const ext = (item.asset.filename.split(".").pop() || "mp4").toLowerCase();
        const mime = ext === "mov" ? "video/quicktime" : "video/mp4";
        let thumbUri: string | null = null;
        try {
          const thumbnail = await VideoThumbnails.getThumbnailAsync(localUri, { time: 0 });
          thumbUri = thumbnail.uri;
        } catch {
          thumbUri = null;
        }
        updateItem(index, {
          videoBase64: `data:${mime};base64,${base64}`,
          previewUri: thumbUri,
          loaded: true,
          loading: false,
        });
      } else {
        const base64 = await FileSystem.readAsStringAsync(localUri, { encoding: "base64" });
        const dataUri = `data:image/jpeg;base64,${base64}`;
        const processed = await api.processPhoto(dataUri, info.location ?? null);
        updateItem(index, {
          photoBase64: processed.normalized_photo,
          previewUri: processed.normalized_photo,
          exif: processed.exif,
          location: processed.exif.locationName ?? "",
          loaded: true,
          loading: false,
        });
      }
    } catch (e) {
      updateItem(index, {
        loading: false,
        error: e instanceof ApiError ? e.message : String(e),
      });
    }
  }

  async function handleGenerateCaption() {
    if (!current?.photoBase64) return;
    setGeneratingCaption(true);
    try {
      const result = await api.analyzeImage(current.photoBase64, current.location, current.exif?.dateTaken ?? undefined);
      updateItem(currentIndex, {
        caption: result.captions[0]?.text ?? "",
        contentType: result.content_type ?? "",
        hashtagsText: current.hashtagsText.trim() ? current.hashtagsText : result.hashtags.join(" "),
      });
    } catch (e) {
      Alert.alert("Erro ao gerar legenda", e instanceof ApiError ? e.message : String(e));
    } finally {
      setGeneratingCaption(false);
    }
  }

  async function handleGenerateHashtags() {
    if (!current) return;
    setGeneratingHashtags(true);
    try {
      const result = await api.generateHashtags(current.caption, current.location);
      updateItem(currentIndex, { hashtagsText: result.hashtags.join(" ") });
    } catch (e) {
      Alert.alert("Erro ao gerar hashtags", e instanceof ApiError ? e.message : String(e));
    } finally {
      setGeneratingHashtags(false);
    }
  }

  function handleSkip() {
    goToNextOrFinish();
  }

  async function handleAddAndAdvance() {
    if (!current?.loaded) return;
    if (!selectedAccount) {
      Alert.alert("Escolha uma conta", "Conecte e selecione uma conta do Instagram na aba Contas.");
      return;
    }
    setSubmitting(true);
    try {
      const hashtags = current.hashtagsText
        .split(/\s+/)
        .map((h) => h.trim())
        .filter(Boolean);
      const tagged_people = parseTaggedAccounts(current.taggedText);
      const base = {
        caption: current.caption,
        hashtags,
        location: current.location,
        tagged_people,
        ig_account_id: selectedAccount.id,
      };
      const mediaField =
        current.mediaKind === "photo"
          ? { photo: current.photoBase64 ?? undefined }
          : { video: current.videoBase64 ?? undefined };

      if (current.destination === "both") {
        await api.createPost({ ...base, ...mediaField, post_type: "feed" });
        await api.createPost({ ...base, ...mediaField, post_type: "story" });
      } else {
        await api.createPost({ ...base, ...mediaField, post_type: current.destination });
      }
      goToNextOrFinish();
    } catch (e) {
      Alert.alert("Erro ao adicionar à fila", e instanceof ApiError ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  function goToNextOrFinish() {
    if (currentIndex + 1 < items.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      Alert.alert("Pronto", "Itens do álbum processados.");
      router.replace("/fila");
    }
  }

  function handleCancel() {
    const remaining = items.length - currentIndex;
    if (remaining <= 1) {
      router.back();
      return;
    }
    Alert.alert(
      "Sair sem terminar?",
      `Ainda faltam ${remaining} item(ns) por revisar. Eles não vão aparecer de novo automaticamente — você pode adicioná-los depois pela galeria em "Novo post".`,
      [
        { text: "Continuar revisando", style: "cancel" },
        { text: "Sair mesmo assim", style: "destructive", onPress: () => router.back() },
      ],
    );
  }

  if (items.length === 0 || !current) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel}>
          <Text style={styles.cancelLink}>Sair</Text>
        </TouchableOpacity>
        <Text style={styles.counter}>
          {currentIndex + 1} / {items.length}
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {current.loading ? (
        <View style={styles.previewBox}>
          <ActivityIndicator color={colors.red} size="large" />
        </View>
      ) : current.error ? (
        <View style={styles.previewBox}>
          <Text style={styles.errorText}>⚠️ {current.error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadItem(currentIndex)}>
            <Text style={styles.retryButtonText}>Tentar de novo</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          {current.previewUri ? (
            <Image source={{ uri: current.previewUri }} style={styles.preview} resizeMode="cover" />
          ) : (
            <View style={[styles.preview, styles.previewFallback]}>
              <Ionicons name="videocam" size={32} color={colors.grayText} />
            </View>
          )}
          {current.mediaKind === "video" ? (
            <View style={styles.videoBadge}>
              <Text style={styles.videoBadgeText}>🎬 Vídeo</Text>
            </View>
          ) : null}
        </View>
      )}

      {current.loaded ? (
        <>
          <View style={styles.destinationRow}>
            {(["feed", "story", "both"] as Destination[]).map((d) => (
              <TouchableOpacity
                key={d}
                style={[styles.destinationChip, current.destination === d && styles.destinationChipActive]}
                onPress={() => updateItem(currentIndex, { destination: d })}
              >
                <Text
                  style={[
                    styles.destinationChipText,
                    current.destination === d && styles.destinationChipTextActive,
                  ]}
                >
                  {d === "feed" ? "Feed" : d === "story" ? "Stories" : "Ambos"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Field label="Local">
            <TextInput
              value={current.location}
              onChangeText={(text) => updateItem(currentIndex, { location: text })}
              placeholder="Sem localização"
              placeholderTextColor={colors.grayText}
              style={styles.input}
            />
          </Field>

          <Field label="Marcar contas">
            <TextInput
              value={current.taggedText}
              onChangeText={(text) => updateItem(currentIndex, { taggedText: text })}
              placeholder="@conta1, @conta2 (opcional)"
              placeholderTextColor={colors.grayText}
              autoCapitalize="none"
              style={styles.input}
            />
          </Field>

          <Field
            label="Legenda"
            action={
              current.mediaKind === "photo" ? (
                <TouchableOpacity onPress={handleGenerateCaption} disabled={generatingCaption}>
                  {generatingCaption ? (
                    <ActivityIndicator color={colors.red} size="small" />
                  ) : (
                    <Text style={styles.actionLink}>✨ Gerar com IA</Text>
                  )}
                </TouchableOpacity>
              ) : null
            }
          >
            <TextInput
              value={current.caption}
              onChangeText={(text) => updateItem(currentIndex, { caption: text })}
              placeholder="Escreva uma legenda"
              placeholderTextColor={colors.grayText}
              style={[styles.input, styles.multiline]}
              multiline
            />
          </Field>

          <Field
            label="Hashtags"
            action={
              <TouchableOpacity onPress={handleGenerateHashtags} disabled={generatingHashtags}>
                {generatingHashtags ? (
                  <ActivityIndicator color={colors.red} size="small" />
                ) : (
                  <Text style={styles.actionLink}>✨ Gerar da legenda</Text>
                )}
              </TouchableOpacity>
            }
          >
            <TextInput
              value={current.hashtagsText}
              onChangeText={(text) => updateItem(currentIndex, { hashtagsText: text })}
              placeholder="#exemplo #outraHashtag"
              placeholderTextColor={colors.grayText}
              style={[styles.input, styles.multiline]}
              multiline
            />
          </Field>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.skipButton} onPress={handleSkip} disabled={submitting}>
              <Text style={styles.skipButtonText}>Pular este item</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.addButton} onPress={handleAddAndAdvance} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.addButtonText}>
                  {currentIndex + 1 < items.length ? "Adicionar e ir pro próximo" : "Adicionar e finalizar"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cancelLink: { color: colors.grayText, fontSize: 14, fontWeight: "600" },
  counter: { fontSize: 14, fontWeight: "700", color: colors.ink },
  preview: { width: "100%", height: 320, borderRadius: 14, backgroundColor: colors.cream2 },
  previewFallback: { alignItems: "center", justifyContent: "center" },
  previewBox: {
    width: "100%",
    height: 320,
    borderRadius: 14,
    backgroundColor: colors.cream2,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  errorText: { color: colors.redDark, fontSize: 13, textAlign: "center", paddingHorizontal: 20 },
  retryButton: {
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  retryButtonText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  videoBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(17,17,17,0.75)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  videoBadgeText: { color: colors.white, fontSize: 12, fontWeight: "600" },
  destinationRow: { flexDirection: "row", gap: 8 },
  destinationChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    alignItems: "center",
  },
  destinationChipActive: { backgroundColor: colors.red, borderColor: colors.red },
  destinationChipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  destinationChipTextActive: { color: colors.white },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.ink,
  },
  multiline: { minHeight: 70, textAlignVertical: "top" },
  actionLink: { fontSize: 13, color: colors.red, fontWeight: "600" },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  skipButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  skipButtonText: { color: colors.grayText, fontSize: 14, fontWeight: "600" },
  addButton: {
    flex: 2,
    backgroundColor: colors.red,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  addButtonText: { color: colors.white, fontSize: 14, fontWeight: "700" },
});
