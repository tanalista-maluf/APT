import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { api, ApiError } from "@/lib/api";
import { colors } from "@/lib/theme";

const DEFAULT_THEMES = [
  { name: "Cidades", photo_count: 5 },
  { name: "Highlights", photo_count: 5 },
  { name: "Pratos e Bebidas Típicas", photo_count: 5 },
  { name: "Locais Instagramáveis", photo_count: 5 },
  { name: "Dicas Práticas", photo_count: 5 },
];

export default function NovaLeva() {
  const [presets, setPresets] = useState<{ name: string; roteiro_text: string }[]>([]);
  const [loadingPresets, setLoadingPresets] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [themes, setThemes] = useState(DEFAULT_THEMES);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api
      .presetExpeditions()
      .then((r) => setPresets(r.expeditions))
      .catch((e) => Alert.alert("Erro ao carregar expedições", e instanceof ApiError ? e.message : String(e)))
      .finally(() => setLoadingPresets(false));
  }, []);

  function toggle(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function toggleTheme(name: string) {
    setThemes((prev) => {
      const exists = prev.some((t) => t.name === name);
      if (exists) return prev.filter((t) => t.name !== name);
      return [...prev, { name, photo_count: 5 }];
    });
  }

  async function handleCreate() {
    if (selected.size === 0) {
      Alert.alert("Escolha ao menos 1 expedição");
      return;
    }
    if (themes.length === 0) {
      Alert.alert("Escolha ao menos 1 tema");
      return;
    }
    setCreating(true);
    try {
      const expeditions = presets.filter((p) => selected.has(p.name));
      const createResult = await api.createContentBatch({ expeditions, themes });
      await api.generateBatchText(createResult.batch_id);
      await api.startBatchPhotoDownload(createResult.batch_id);
      router.replace({ pathname: "/conteudo/[id]", params: { id: createResult.batch_id } });
    } catch (e) {
      Alert.alert("Erro ao criar leva", e instanceof ApiError ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  }

  if (loadingPresets) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Expedições ({selected.size} selecionada(s))</Text>
      <Text style={styles.hint}>
        Cada expedição selecionada gera um carrossel por tema abaixo (texto via IA + fotos do
        Unsplash). Isso roda em background no servidor.
      </Text>
      <View style={styles.chipWrap}>
        {presets.map((p) => {
          const active = selected.has(p.name);
          return (
            <TouchableOpacity
              key={p.name}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => toggle(p.name)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Temas ({themes.length})</Text>
      <View style={styles.chipWrap}>
        {DEFAULT_THEMES.map((t) => {
          const active = themes.some((x) => x.name === t.name);
          return (
            <TouchableOpacity
              key={t.name}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => toggleTheme(t.name)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={[styles.submitButton, (creating || selected.size === 0) && styles.disabled]}
        onPress={handleCreate}
        disabled={creating || selected.size === 0}
      >
        {creating ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.submitButtonText}>Gerar conteúdo</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: colors.ink, marginTop: 10 },
  hint: { fontSize: 12, color: colors.grayText, lineHeight: 17 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  chipActive: { backgroundColor: colors.red, borderColor: colors.red },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: colors.white },
  submitButton: {
    backgroundColor: colors.red,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 16,
  },
  submitButtonText: { color: colors.white, fontSize: 16, fontWeight: "700" },
  disabled: { opacity: 0.6 },
});
