import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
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
import StoryPhotoEditor from "@/components/StoryPhotoEditor";
import Field from "@/components/Field";
import ScheduleField from "@/components/ScheduleField";
import { parseTaggedAccounts } from "@/lib/text";
import { extractGpsFromExif } from "@/lib/gps";

type PostType = "feed" | "story";
type MediaKind = "photo" | "video";
type Mode = "single" | "carousel";
type CarouselItem = { base64: string; altText: string };

const CAROUSEL_MIN = 2;
const CAROUSEL_MAX = 10;

const MOODS = [
  { id: "pin", label: "📍 Só Local" },
  { id: "maluf", label: "✍️ Meu Estilo" },
  { id: "espirituosa", label: "Espirituosa" },
  { id: "seca", label: "Seca" },
  { id: "ironica", label: "Irônica" },
  { id: "storyteller", label: "Storyteller" },
  { id: "zoeira", label: "Zoeira" },
  { id: "cronica", label: "Crônica" },
];

export default function NovoPost() {
  const { accounts, selectedAccount, selectAccount } = useAccounts();

  const [mode, setMode] = useState<Mode>("single");

  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [videoBase64, setVideoBase64] = useState<string | null>(null);
  const [exif, setExif] = useState<Exif | null>(null);
  const [postType, setPostType] = useState<PostType>("feed");
  const [caption, setCaption] = useState("");
  const [captionOptions, setCaptionOptions] = useState<Caption[]>([]);
  const [contentType, setContentType] = useState("");
  const [rewritingMood, setRewritingMood] = useState<string | null>(null);
  const [hashtagsText, setHashtagsText] = useState("");
  const [location, setLocation] = useState("");
  const [taggedText, setTaggedText] = useState("");

  const [carouselItems, setCarouselItems] = useState<CarouselItem[]>([]);

  const [storyEditedPhoto, setStoryEditedPhoto] = useState<string | null>(null);
  const [editorImageUri, setEditorImageUri] = useState<string | null>(null);

  const [scheduleLater, setScheduleLater] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(() => new Date(Date.now() + 30 * 60 * 1000));
  const [showPicker, setShowPicker] = useState(false);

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
    setContentType("");
    setHashtagsText("");
    setLocation("");
    setTaggedText("");
    setCarouselItems([]);
    setStoryEditedPhoto(null);
    setEditorImageUri(null);
    setScheduleLater(false);
    setScheduleDate(new Date(Date.now() + 30 * 60 * 1000));
  }

  async function openStoryEditor() {
    if (!photoBase64) return;
    const base64Data = photoBase64.split(",").pop() ?? "";
    const path = `${FileSystem.cacheDirectory}story_edit_input_${Date.now()}.jpg`;
    await FileSystem.writeAsStringAsync(path, base64Data, { encoding: "base64" });
    setEditorImageUri(path);
  }

  async function pickCarousel() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permissão necessária", "Autorize o acesso à galeria para continuar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: true,
      quality: 0.9,
      allowsMultipleSelection: true,
      selectionLimit: CAROUSEL_MAX,
    });
    if (result.canceled) return;
    const items = result.assets
      .filter((a) => a.base64)
      .slice(0, CAROUSEL_MAX)
      .map((a) => ({ base64: `data:image/jpeg;base64,${a.base64}`, altText: "" }));
    if (items.length < CAROUSEL_MIN) {
      Alert.alert("Carrossel precisa de pelo menos 2 fotos", "Escolha mais fotos para continuar.");
      return;
    }
    setCarouselItems(items);
  }

  function removeCarouselItem(index: number) {
    setCarouselItems((prev) => prev.filter((_, i) => i !== index));
  }

  function setCarouselAltText(index: number, text: string) {
    setCarouselItems((prev) => prev.map((item, i) => (i === index ? { ...item, altText: text } : item)));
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
            exif: true,
            videoMaxDuration: 90,
          })
        : await ImagePicker.launchCameraAsync({
            mediaTypes: ["images", "videos"],
            base64: true,
            quality: 0.9,
            exif: true,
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
    const gps = extractGpsFromExif(asset.exif);
    setProcessing("photo");
    try {
      const processed = await api.processPhoto(dataUri, gps);
      setMediaKind("photo");
      setPhotoBase64(processed.normalized_photo);
      setPreviewUri(processed.normalized_photo);
      setExif(processed.exif);
      setLocation(processed.exif.locationName ?? "");
      setStoryEditedPhoto(null);
      setEditorImageUri(null);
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
      setContentType(result.content_type ?? "");
      if (result.hashtags.length && !hashtagsText.trim()) {
        setHashtagsText(result.hashtags.join(" "));
      }
    } catch (e) {
      Alert.alert("Erro ao gerar legenda", e instanceof ApiError ? e.message : String(e));
    } finally {
      setGeneratingCaption(false);
    }
  }

  async function handleRewriteMood(moodId: string) {
    if (moodId === "pin" && !location.trim()) {
      Alert.alert("Sem localização", "Preencha o campo Local para usar o modo \"Só Local\".");
      return;
    }
    setRewritingMood(moodId);
    try {
      const result = await api.rewriteCaption({
        caption,
        mood: moodId,
        location,
        content_type: contentType,
      });
      setCaption(result.caption);
    } catch (e) {
      Alert.alert("Erro ao reescrever legenda", e instanceof ApiError ? e.message : String(e));
    } finally {
      setRewritingMood(null);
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
    if (mode === "single" && !mediaKind) return;
    if (mode === "carousel" && carouselItems.length < CAROUSEL_MIN) return;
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
      const tagged_people = parseTaggedAccounts(taggedText);
      const schedule_date = scheduleLater ? scheduleDate.toISOString() : undefined;

      if (mode === "carousel") {
        await api.createPost({
          photos: carouselItems.map((i) => i.base64),
          alt_texts: carouselItems.map((i) => i.altText),
          caption,
          hashtags,
          location,
          tagged_people,
          post_type: "carousel",
          ig_account_id: selectedAccount.id,
          schedule_date,
        });
      } else {
        await api.createPost({
          photo: mediaKind === "photo" ? storyEditedPhoto ?? photoBase64 ?? undefined : undefined,
          video: mediaKind === "video" ? videoBase64 ?? undefined : undefined,
          caption,
          hashtags,
          location,
          tagged_people,
          post_type: postType,
          ig_account_id: selectedAccount.id,
          schedule_date,
        });
      }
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

      <View style={styles.typeRow}>
        <TouchableOpacity
          style={[styles.typeChip, mode === "single" && styles.typeChipActive]}
          onPress={() => { reset(); setMode("single"); }}
        >
          <Text style={[styles.typeChipText, mode === "single" && styles.typeChipTextActive]}>
            Foto / Vídeo
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.typeChip, mode === "carousel" && styles.typeChipActive]}
          onPress={() => { reset(); setMode("carousel"); }}
        >
          <Text style={[styles.typeChipText, mode === "carousel" && styles.typeChipTextActive]}>
            Carrossel
          </Text>
        </TouchableOpacity>
      </View>

      {mode === "carousel" ? (
        <>
          {carouselItems.length === 0 ? (
            <TouchableOpacity style={styles.pickButton} onPress={pickCarousel}>
              <Text style={styles.pickButtonText}>🖼️ Selecionar fotos</Text>
              <Text style={styles.pickButtonHint}>de 2 a 10 fotos</Text>
            </TouchableOpacity>
          ) : (
            <>
              <ScrollView horizontal style={styles.carouselStrip} showsHorizontalScrollIndicator={false}>
                {carouselItems.map((item, index) => (
                  <View key={index} style={styles.carouselItem}>
                    <Image source={{ uri: item.base64 }} style={styles.carouselThumb} />
                    <TouchableOpacity
                      style={styles.carouselRemove}
                      onPress={() => removeCarouselItem(index)}
                    >
                      <Text style={styles.carouselRemoveText}>✕</Text>
                    </TouchableOpacity>
                    <TextInput
                      value={item.altText}
                      onChangeText={(text) => setCarouselAltText(index, text)}
                      placeholder="Alt text (opcional)"
                      placeholderTextColor={colors.grayText}
                      style={styles.carouselAltInput}
                    />
                  </View>
                ))}
              </ScrollView>
              <TouchableOpacity onPress={() => setCarouselItems([])}>
                <Text style={styles.changePhoto}>Trocar fotos</Text>
              </TouchableOpacity>

              <Field label="Local">
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  placeholder="Sem localização"
                  placeholderTextColor={colors.grayText}
                  style={styles.input}
                />
              </Field>

              <Field label="Marcar contas">
                <TextInput
                  value={taggedText}
                  onChangeText={setTaggedText}
                  placeholder="@conta1, @conta2 (opcional)"
                  placeholderTextColor={colors.grayText}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </Field>

              <Field label="Legenda">
                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  placeholder="Escreva uma legenda para o carrossel"
                  placeholderTextColor={colors.grayText}
                  style={[styles.input, styles.multiline]}
                  multiline
                />
              </Field>

              <Field label="Reescrever legenda com outro tom">
                <MoodRow busy={rewritingMood} onPick={handleRewriteMood} />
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
                  value={hashtagsText}
                  onChangeText={setHashtagsText}
                  placeholder="#exemplo #outraHashtag"
                  placeholderTextColor={colors.grayText}
                  style={[styles.input, styles.multiline]}
                  multiline
                />
              </Field>

              <ScheduleField
                later={scheduleLater}
                setLater={setScheduleLater}
                date={scheduleDate}
                setDate={setScheduleDate}
                showPicker={showPicker}
                setShowPicker={setShowPicker}
              />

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
        </>
      ) : !previewUri ? (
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
                onPress={() => {
                  setPostType(type);
                  setStoryEditedPhoto(null);
                  setEditorImageUri(null);
                }}
              >
                <Text style={[styles.typeChipText, postType === type && styles.typeChipTextActive]}>
                  {type === "feed" ? "Feed" : "Stories"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {postType === "story" && mediaKind === "photo" ? (
            <TouchableOpacity style={styles.editStoryButton} onPress={openStoryEditor}>
              <Text style={styles.editStoryButtonText}>
                {storyEditedPhoto ? "✓ Editado — toque para ajustar" : "🎨 Editar foto do Story"}
              </Text>
              <Text style={styles.editStoryButtonHint}>corte, filtro e texto sobre a imagem</Text>
            </TouchableOpacity>
          ) : null}

          <Field label="Local">
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="Sem localização"
              placeholderTextColor={colors.grayText}
              style={styles.input}
            />
          </Field>

          <Field label="Marcar contas">
            <TextInput
              value={taggedText}
              onChangeText={setTaggedText}
              placeholder="@conta1, @conta2 (opcional)"
              placeholderTextColor={colors.grayText}
              autoCapitalize="none"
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

          <Field label="Reescrever legenda com outro tom">
            <MoodRow busy={rewritingMood} onPick={handleRewriteMood} />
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
              value={hashtagsText}
              onChangeText={setHashtagsText}
              placeholder="#exemplo #outraHashtag"
              placeholderTextColor={colors.grayText}
              style={[styles.input, styles.multiline]}
              multiline
            />
          </Field>

          <ScheduleField
            later={scheduleLater}
            setLater={setScheduleLater}
            date={scheduleDate}
            setDate={setScheduleDate}
            showPicker={showPicker}
            setShowPicker={setShowPicker}
          />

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

      <Modal visible={!!editorImageUri} animationType="slide" onRequestClose={() => setEditorImageUri(null)}>
        <ScrollView contentContainerStyle={styles.editorModalContent}>
          {editorImageUri ? (
            <StoryPhotoEditor
              imageUri={editorImageUri}
              initialLocation={location}
              onCancel={() => setEditorImageUri(null)}
              onApply={(resultUri) => {
                setStoryEditedPhoto(resultUri);
                setEditorImageUri(null);
              }}
            />
          ) : null}
        </ScrollView>
      </Modal>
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


function MoodRow({ busy, onPick }: { busy: string | null; onPick: (moodId: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.moodRow}>
        {MOODS.map((mood) => (
          <TouchableOpacity
            key={mood.id}
            style={styles.moodChip}
            onPress={() => onPick(mood.id)}
            disabled={busy !== null}
          >
            {busy === mood.id ? (
              <ActivityIndicator color={colors.red} size="small" />
            ) : (
              <Text style={styles.moodChipText}>{mood.label}</Text>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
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
  carouselStrip: { marginTop: 4 },
  carouselItem: { width: 140, marginRight: 10 },
  carouselThumb: {
    width: 140,
    height: 140,
    borderRadius: 12,
    backgroundColor: colors.cream2,
  },
  carouselRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(17,17,17,0.75)",
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  carouselRemoveText: { color: colors.white, fontSize: 13, fontWeight: "700" },
  carouselAltInput: {
    marginTop: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 12,
    color: colors.ink,
  },
  scheduleRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  editStoryButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  editStoryButtonText: { fontSize: 14, fontWeight: "700", color: colors.ink },
  editStoryButtonHint: { fontSize: 11, color: colors.grayText, marginTop: 2 },
  moodRow: { flexDirection: "row", gap: 8 },
  moodChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    minWidth: 44,
    alignItems: "center",
  },
  moodChipText: { fontSize: 12, fontWeight: "600", color: colors.ink },
  editorModalContent: {
    padding: 16,
    paddingTop: 50,
    alignItems: "center",
    backgroundColor: colors.cream,
    minHeight: "100%",
  },
});
