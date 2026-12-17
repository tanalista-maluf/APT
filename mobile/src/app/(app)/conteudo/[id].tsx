import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { api, ApiError, type BatchTheme, type ContentBatch } from "@/lib/api";
import { useAccounts } from "@/lib/accounts";
import { colors } from "@/lib/theme";

const ACTIVE_STATUSES = new Set(["generating_text", "downloading_photos"]);

export default function LevaDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { selectedAccount } = useAccounts();
  const [batch, setBatch] = useState<ContentBatch | null>(null);
  const [themes, setThemes] = useState<BatchTheme[]>([]);
  const [estHours, setEstHours] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await api.getContentBatchProgress(id);
      setBatch(result.batch);
      setThemes(result.themes);
      setEstHours(result.estimated_hours_remaining);
    } catch (e) {
      Alert.alert("Erro ao carregar leva", e instanceof ApiError ? e.message : String(e));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().finally(() => setLoading(false));

      timerRef.current = setInterval(load, 6000);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }, [load]),
  );

  useEffect(() => {
    if (batch && !ACTIVE_STATUSES.has(batch.status) && timerRef.current) {
      clearInterval(timerRef.current);
    }
  }, [batch]);

  async function handleSchedule(theme: BatchTheme) {
    const key = `${theme.expedition_id}:${theme.theme_id}`;
    setBusyKey(key);
    try {
      await api.scheduleContentTheme(id, {
        expedition_id: theme.expedition_id,
        theme_id: theme.theme_id,
        ig_account_id: selectedAccount?.id,
      });
      Alert.alert("Agendado", "O carrossel foi adicionado à fila.");
      await load();
    } catch (e) {
      Alert.alert("Erro ao agendar", e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRetry(batchId: string, itemId: string) {
    setBusyKey(itemId);
    try {
      await api.retryContentItem(batchId, itemId);
      await load();
    } catch (e) {
      Alert.alert("Erro ao tentar de novo", e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusyKey(null);
    }
  }

  function handleCancel() {
    Alert.alert("Cancelar leva", "Interrompe a geração de texto e download de fotos. Continuar?", [
      { text: "Voltar", style: "cancel" },
      {
        text: "Cancelar leva",
        style: "destructive",
        onPress: async () => {
          await api.cancelContentBatch(id);
          await load();
        },
      },
    ]);
  }

  function handleDelete() {
    Alert.alert("Apagar leva", "Remove a leva e as fotos não usadas. Não afeta posts já agendados.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Apagar",
        style: "destructive",
        onPress: async () => {
          await api.deleteContentBatch(id);
          router.back();
        },
      },
    ]);
  }

  if (loading || !batch) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  const totals = batch.totals;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{batch.name}</Text>
      <Text style={styles.statusText}>
        {STATUS_LABELS[batch.status] ?? batch.status}
        {ACTIVE_STATUSES.has(batch.status) && estHours > 0 ? ` · ~${estHours}h restantes` : ""}
      </Text>
      {totals ? (
        <Text style={styles.totalsText}>
          Textos {totals.text_done}/{totals.total} · Fotos {totals.photo_done}/{totals.total}
        </Text>
      ) : null}

      <View style={styles.actionsRow}>
        {ACTIVE_STATUSES.has(batch.status) ? (
          <TouchableOpacity style={styles.secondaryButton} onPress={handleCancel}>
            <Text style={styles.secondaryButtonText}>Cancelar leva</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity style={styles.dangerButton} onPress={handleDelete}>
          <Text style={styles.dangerButtonText}>Apagar leva</Text>
        </TouchableOpacity>
      </View>

      {themes.map((theme) => {
        const key = `${theme.expedition_id}:${theme.theme_id}`;
        const busy = busyKey === key;
        const errorItems = theme.items.filter((it) => it.text_status === "error" || it.photo_status === "error");
        return (
          <View key={key} style={styles.themeCard}>
            <Text style={styles.themeTitle}>
              {theme.expedition_name} — {theme.theme_name}
            </Text>
            <Text style={styles.themeMeta}>
              {theme.items.filter((it) => it.photo_status === "done").length}/{theme.items.length} fotos prontas
            </Text>

            {errorItems.length > 0 ? (
              <View style={styles.errorBox}>
                {errorItems.map((it) => (
                  <View key={it.id} style={styles.errorRow}>
                    <Text style={styles.errorText} numberOfLines={1}>
                      ⚠️ {it.text_error || it.photo_error || "erro"}
                    </Text>
                    <TouchableOpacity
                      disabled={busyKey === it.id}
                      onPress={() => handleRetry(batch.id, it.id)}
                    >
                      <Text style={styles.retryLink}>
                        {busyKey === it.id ? "…" : "Tentar de novo"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            {theme.scheduled ? (
              <View style={styles.scheduledBadge}>
                <Text style={styles.scheduledBadgeText}>✓ Já agendado na fila</Text>
              </View>
            ) : theme.ready ? (
              <TouchableOpacity
                style={styles.scheduleButton}
                onPress={() => handleSchedule(theme)}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <Text style={styles.scheduleButtonText}>Agendar este carrossel</Text>
                )}
              </TouchableOpacity>
            ) : (
              <Text style={styles.pendingText}>Ainda gerando…</Text>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const STATUS_LABELS: Record<string, string> = {
  draft: "Rascunho",
  generating_text: "Gerando textos…",
  downloading_photos: "Baixando fotos…",
  done: "Pronto",
  cancelled: "Cancelado",
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { fontSize: 18, fontWeight: "800", color: colors.ink },
  statusText: { fontSize: 13, color: colors.grayText },
  totalsText: { fontSize: 12, color: colors.grayText },
  actionsRow: { flexDirection: "row", gap: 10, marginVertical: 6 },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryButtonText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  dangerButton: {
    flex: 1,
    backgroundColor: colors.redDark,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  dangerButtonText: { color: colors.white, fontSize: 13, fontWeight: "700" },
  themeCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    padding: 14,
    gap: 6,
    marginTop: 8,
  },
  themeTitle: { fontSize: 14, fontWeight: "700", color: colors.ink },
  themeMeta: { fontSize: 12, color: colors.grayText },
  errorBox: { gap: 4, marginTop: 4 },
  errorRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  errorText: { flex: 1, fontSize: 11, color: colors.redDark, marginRight: 8 },
  retryLink: { fontSize: 11, color: colors.red, fontWeight: "700" },
  scheduledBadge: {
    backgroundColor: "#E4F8E9",
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: "center",
    marginTop: 4,
  },
  scheduledBadgeText: { color: colors.green, fontSize: 12, fontWeight: "700" },
  scheduleButton: {
    backgroundColor: colors.red,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 4,
  },
  scheduleButtonText: { color: colors.white, fontSize: 13, fontWeight: "700" },
  pendingText: { fontSize: 12, color: colors.grayText, marginTop: 4 },
});
