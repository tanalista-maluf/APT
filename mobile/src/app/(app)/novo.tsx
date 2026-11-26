import { useState } from "react";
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
import { Link } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as VideoThumbnails from "expo-video-thumbnails";
import { api, ApiError, type Caption, type Exif } from "@/lib/api";
import { useAccounts } from "@/lib/accounts";
import { colors } from "@/lib/theme";

type PostType = "feed" | "story";
type MediaKind = "photo" | "video";

export default function NovoPost() {
  const { accounts, selectedAccount, selectAccount } = useAccounts();

  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [videoBase64, setVideoBase64] = useState<string | null>(null);
  const [exif, setExif] = useState<Exif | null>(null);
  const [postType, setPostType] = useState<PostType>("feed");
  const [caption, setCaption] = useState("");
  const [captionOptions, setCaptionOptions] = useState<Caption[]>([]);
  const [hashtagsText, setHashtagsText] = useState("");
  const [location, setLocation] = useState("");

  const [processing, setProcessing] = useState<MediaKind | null>(null);
  const [generatingCaption, setGeneratingCaption] = useState(false);
  const [generatingHashtags, setGeneratingHashtags] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setMediaKind(null);
    setPreviewUri(null);
    setPhotoBase64(null);
    setVideoBase64(null);
    setExif(null);
    setPostType("feed");
    setCaption("");
    setCaptionOptions([]);
    setHashtagsText("");
    setLocation("");
  }

  async function pickFrom(source: "library" | "camera") {
    const permission =
      source === "library"
        ? await ImagePicker.requestMediaLibraryPermissionsAsync()
        : await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permissão necessária", "Autorize o acesso para continuar.");
      return;
    }

    const result =
      source === "library"
        ? await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images", "videos"],
            base64: true,
            quality: 0.9,
            videoMaxDuration: 90,
          })
        : await ImagePicker.launchCameraAsync({
            mediaTypes: ["images", "videos"],
            base64: true,
            quality: 0.9,
            videoMaxDuration: 90,
          });

    if (result.canceled) return;
    const asset = result.assets[0];

    if (asset.type === "video") {
      setProcessing("video");
      try {
        const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: "base64" });
        const mime = asset.mimeType || "video/mp4";
        const thumbnail = await VideoThumbnails.getThumbnailAsync(asset.uri, { time: 0 });
        setMediaKind("video");
        setVideoBase64(`data:${mime};base64,${base64}`);
        setPreviewUri(thumbnail.uri);
        setLocation("");
      } catch (e) {
        Alert.alert("Erro ao preparar o vídeo", String(e));
      } finally {
        setProcessing(null);
      }
      return;
    }

    if (!asset.base64) return;
    const dataUri = `data:image/jpeg;base64,${asset.base64}`;
    setProcessing("photo");
    try {
      const processed = await api.processPhoto(dataUri);
      setMediaKind("photo");
      setPhotoBase64(processed.normalized_photo);
      setPreviewUri(processed.normalized_photo);
      setExif(processed.exif);
      setLocation(processed.exif.locationName ?? "");
    } catch (e) {
      Alert.alert("Erro ao processar a foto", e instanceof ApiError ? e.message : String(e));
    } finally {
      setProcessing(null);
    }
  }

  async function handleGenerateCaption() {
    if (!photoBase64) return;
    setGeneratingCaption(true);
    try {
      const result = await api.analyzeImage(photoBase64, location, exif?.dateTaken ?? undefined);
      setCaptionOptions(result.captions);
      setCaption(result.captions[0]?.text ?? "");
      if (result.hashtags.length && !hashtagsText.trim()) {
        setHashtagsText(result.hashtags.join(" "));
      }
    } catch (e) {
      Alert.alert("Erro ao gerar legenda", e instanceof ApiError ? e.message : String(e));
    } finally {
      setGeneratingCaption(false);
    }
  }

  async function handleGenerateHashtags() {
    setGeneratingHashtags(true);
    try {
      const result = await api.generateHashtags(caption, location);
      setHashtagsText(result.hashtags.join(" "));
    } catch (e) {
      Alert.alert("Erro ao gerar hashtags", e instanceof ApiError ? e.message : String(e));
    } finally {
      setGeneratingHashtags(false);
    }
  }

  async function handleSubmit() {
    if (!mediaKind) return;
    if (!selectedAccount) {
      Alert.alert("Escolha uma conta", "Conecte e selecione uma conta do Instagram na aba Contas.");
      return;
    }
    setSubmitting(true);
    try {
      const hashtags = hashtagsText
        .split(/\s+/)
        .map((h) => h.trim())
        .filter(Boolean);
      await api.createPost({
        photo: mediaKind === "photo" ? photoBase64 ?? undefined : undefined,
        video: mediaKind === "video" ? videoBase64 ?? undefined : undefined,
        caption,
        hashtags,
        location,
        post_type: postType,
        ig_account_id: selectedAccount.id,
      });
      Alert.alert("Adicionado à fila", "O post foi salvo e aparece na aba Fila.");
      reset();
    } catch (e) {
      Alert.alert("Erro ao salvar", e instanceof ApiError ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <AccountBar
        username={selectedAccount?.username}
        hasAccounts={accounts.length > 0}
        onPress={() => accounts.length > 1 && cycleAccount(accounts, selectedAccount?.id, selectAccount)}
      />

      {!previewUri ? (
        <View style={styles.pickRow}>
          <TouchableOpacity style={styles.pickButton} onPress={() => pickFrom("library")}>
            <Text style={styles.pickButtonText}>🖼️ Galeria</Text>
            <Text style={styles.pickButtonHint}>foto ou vídeo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pickButton} onPress={() => pickFrom("camera")}>
            <Text style={styles.pickButtonText}>📸 Câmera</Text>
            <Text style={styles.pickButtonHint}>foto ou vídeo</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View>
            <Image source={{ uri: previewUri }} style={styles.preview} resizeMode="cover" />
            {mediaKind === "video" ? (
              <View style={styles.videoBadge}>
                <Text style={styles.videoBadgeText}>🎬 Vídeo</Text>
              </View>
            ) : null}
          </View>
          <TouchableOpacity onPress={reset}>
            <Text style={styles.changePhoto}>
              {mediaKind === "video" ? "Trocar vídeo" : "Trocar foto"}
            </Text>
          </TouchableOpacity>

          <View style={styles.typeRow}>
            {(["feed", "story"] as PostType[]).map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.typeChip, postType === type && styles.typeChipActive]}
                onPress={() => setPostType(type)}
              >
                <Text style={[styles.typeChipText, postType === type && styles.typeChipTextActive]}>
                  {type === "feed" ? "Feed" : "Stories"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Field label="Local">
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="Sem localização"
              placeholderTextColor={colors.grayText}
              style={styles.input}
            />
          </Field>

          <Field
            label="Legenda"
            action={
              mediaKind === "photo" ? (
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
              value={caption}
              onChangeText={setCaption}
              placeholder={
                mediaKind === "video" ? "Escreva uma legenda" : "Escreva uma legenda ou gere com IA"
              }
              placeholderTextColor={colors.grayText}
              style={[styles.input, styles.multiline]}
              multiline
            />
            {mediaKind === "video" ? (
              <Text style={styles.fieldNote}>A legenda por IA ainda só funciona para fotos.</Text>
            ) : null}
          </Field>

          {captionOptions.length > 1 ? (
            <View style={styles.captionOptions}>
              {captionOptions.map((c) => (
                <TouchableOpacity
                  key={c.style}
                  style={[styles.captionChip, caption === c.text && styles.captionChipActive]}
                  onPress={() => setCaption(c.text)}
                >
                  <Text style={styles.captionChipLabel}>{c.style}</Text>
                  <Text style={styles.captionChipText} numberOfLines={2}>
                    {c.text}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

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
              value={hashtagsText}
              onChangeText={setHashtagsText}
              placeholder="#exemplo #outraHashtag"
              placeholderTextColor={colors.grayText}
              style={[styles.input, styles.multiline]}
              multiline
            />
          </Field>

          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.submitButtonText}>Adicionar à fila</Text>
            )}
          </TouchableOpacity>
        </>
      )}

      {processing ? (
        <View style={styles.overlay}>
          <ActivityIndicator color={colors.red} size="large" />
          <Text style={styles.overlayText}>
            {processing === "video" ? "Preparando vídeo…" : "Processando foto…"}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function cycleAccount(
  accounts: { id: string }[],
  currentId: string | undefined,
  selectAccount: (id: string) => void,
) {
  const index = accounts.findIndex((a) => a.id === currentId);
  const next = accounts[(index + 1) % accounts.length];
  selectAccount(next.id);
}

function AccountBar({
  username,
  hasAccounts,
  onPress,
}: {
  username?: string;
  hasAccounts: boolean;
  onPress: () => void;
}) {
  if (!hasAccounts) {
    return (
      <Link href="/(app)/contas" asChild>
        <TouchableOpacity style={styles.accountBarEmpty}>
          <Text style={styles.accountBarEmptyText}>
            Nenhuma conta conectada — toque para conectar
          </Text>
        </TouchableOpacity>
      </Link>
    );
  }
  return (
    <TouchableOpacity style={styles.accountBar} onPress={onPress}>
      <Text style={styles.accountBarText}>Postando como @{username}</Text>
    </TouchableOpacity>
  );
}

function Field({
  label,
  action,
  children,
}: {
  label: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  accountBar: {
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  accountBarText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  accountBarEmpty: {
    backgroundColor: "#FBF0D9",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  accountBarEmptyText: { color: "#8A6D1D", fontSize: 13, fontWeight: "600" },
  pickRow: { flexDirection: "row", gap: 12, marginTop: 40 },
  pickButton: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 14,
    paddingVertical: 28,
    alignItems: "center",
  },
  pickButtonText: { fontSize: 16, fontWeight: "600", color: colors.ink },
  pickButtonHint: { fontSize: 11, color: colors.grayText, marginTop: 4 },
  preview: { width: "100%", height: 320, borderRadius: 14, backgroundColor: colors.cream2 },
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
  changePhoto: { color: colors.red, fontSize: 13, textAlign: "center", fontWeight: "600" },
  typeRow: { flexDirection: "row", gap: 8 },
  typeChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  typeChipActive: { backgroundColor: colors.red, borderColor: colors.red },
  typeChipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  typeChipTextActive: { color: colors.white },
  field: { gap: 6 },
  fieldHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.grayText },
  actionLink: { fontSize: 13, color: colors.red, fontWeight: "600" },
  fieldNote: { fontSize: 11, color: colors.grayText },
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
  captionOptions: { gap: 8 },
  captionChip: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 12,
    padding: 10,
  },
  captionChipActive: { borderColor: colors.red },
  captionChipLabel: { fontSize: 11, color: colors.grayText, marginBottom: 2 },
  captionChipText: { fontSize: 13, color: colors.ink },
  submitButton: {
    backgroundColor: colors.red,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
  },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: colors.white, fontSize: 16, fontWeight: "700" },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(244,239,230,0.85)",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  overlayText: { color: colors.ink, fontSize: 14 },
});
