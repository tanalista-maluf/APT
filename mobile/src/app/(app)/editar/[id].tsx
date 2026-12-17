import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { api, ApiError, type Post } from "@/lib/api";
import { colors } from "@/lib/theme";
import { parseTaggedAccounts } from "@/lib/text";

export default function EditarPost() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [caption, setCaption] = useState("");
  const [hashtagsText, setHashtagsText] = useState("");
  const [location, setLocation] = useState("");
  const [taggedText, setTaggedText] = useState("");
  const [scheduleDate, setScheduleDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .listQueue()
      .then((result) => {
        const found = result.posts.find((p) => p.id === id);
        if (!found) {
          Alert.alert("Post não encontrado");
          router.back();
          return;
        }
        setPost(found);
        setCaption(found.caption || "");
        setHashtagsText((found.hashtags || []).join(" "));
        setLocation(found.location || "");
        setTaggedText((found.tagged_people || []).join(", "));
        setScheduleDate(new Date(found.schedule_date));
      })
      .catch((e) => Alert.alert("Erro ao carregar", e instanceof ApiError ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave() {
    if (!post) return;
    setSaving(true);
    try {
      const hashtags = hashtagsText
        .split(/\s+/)
        .map((h) => h.trim())
        .filter(Boolean);
      await api.updatePost(post.id, {
        caption,
        hashtags,
        location,
        tagged_people: parseTaggedAccounts(taggedText),
        schedule_date: scheduleDate.toISOString(),
      });
      Alert.alert("Salvo", "As alterações foram salvas.");
      router.back();
    } catch (e) {
      Alert.alert("Erro ao salvar", e instanceof ApiError ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  if (loading || !post) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Field label="Legenda">
        <TextInput
          value={caption}
          onChangeText={setCaption}
          style={[styles.input, styles.multiline]}
          multiline
          placeholder="Escreva uma legenda"
          placeholderTextColor={colors.grayText}
        />
      </Field>

      <Field label="Hashtags">
        <TextInput
          value={hashtagsText}
          onChangeText={setHashtagsText}
          style={[styles.input, styles.multiline]}
          multiline
          placeholder="#exemplo #outraHashtag"
          placeholderTextColor={colors.grayText}
        />
      </Field>

      <Field label="Local">
        <TextInput
          value={location}
          onChangeText={setLocation}
          style={styles.input}
          placeholder="Sem localização"
          placeholderTextColor={colors.grayText}
        />
      </Field>

      <Field label="Marcar contas">
        <TextInput
          value={taggedText}
          onChangeText={setTaggedText}
          style={styles.input}
          placeholder="@conta1, @conta2 (opcional)"
          placeholderTextColor={colors.grayText}
          autoCapitalize="none"
        />
      </Field>

      <Field label="Agendado para">
        <TouchableOpacity style={styles.input} onPress={() => setShowPicker(true)}>
          <Text style={{ color: colors.ink, fontSize: 15 }}>
            {scheduleDate.toLocaleString("pt-BR")}
          </Text>
        </TouchableOpacity>
        {showPicker ? (
          <DateTimePicker
            value={scheduleDate}
            mode="datetime"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={(_, date) => {
              setShowPicker(Platform.OS === "ios");
              if (date) setScheduleDate(date);
            }}
          />
        ) : null}
      </Field>

      <TouchableOpacity
        style={[styles.submitButton, saving && styles.disabled]}
        onPress={handleSave}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.submitButtonText}>Salvar alterações</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  field: { gap: 6 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.grayText,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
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
  submitButton: {
    backgroundColor: colors.red,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
  },
  submitButtonText: { color: colors.white, fontSize: 16, fontWeight: "700" },
  disabled: { opacity: 0.6 },
});
