import { useCallback, useState } from "react";
import { Link, router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { api, ApiError, type ContentBatch } from "@/lib/api";
import { colors } from "@/lib/theme";

const STATUS_LABELS: Record<string, string> = {
  draft: "Rascunho",
  generating_text: "Gerando textos…",
  downloading_photos: "Baixando fotos…",
  done: "Pronto",
  cancelled: "Cancelado",
};

export default function Conteudo() {
  const [batches, setBatches] = useState<ContentBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api.listContentBatches();
      setBatches(result.batches.slice().reverse());
    } catch (e) {
      Alert.alert("Erro ao carregar levas", e instanceof ApiError ? e.message : String(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().finally(() => setLoading(false));
    }, [load]),
  );

  async function handleRefresh() {
    setRefreshing(true);
    await load().finally(() => setRefreshing(false));
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={batches.length === 0 ? styles.emptyContainer : styles.list}
      data={batches}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      ListHeaderComponent={
        <View style={styles.headerBox}>
          <Text style={styles.hint}>
            Gere carrosséis inteiros (texto + fotos) a partir das expedições 30S, em lote.
          </Text>
          <Link href="/conteudo/nova" asChild>
            <TouchableOpacity style={styles.newButton}>
              <Text style={styles.newButtonText}>+ Nova leva de conteúdo</Text>
            </TouchableOpacity>
          </Link>
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>Nenhuma leva criada ainda.</Text>}
      renderItem={({ item }) => {
        const totals = item.totals;
        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push({ pathname: "/conteudo/[id]", params: { id: item.id } })}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <StatusChip status={item.status} />
            </View>
            <Text style={styles.cardMeta}>
              {item.expeditions.length} expedição(ões) · {item.themes.length} tema(s)
            </Text>
            {totals ? (
              <Text style={styles.cardMeta}>
                Textos: {totals.text_done}/{totals.total} · Fotos: {totals.photo_done}/{totals.total}
              </Text>
            ) : null}
          </TouchableOpacity>
        );
      }}
    />
  );
}

function StatusChip({ status }: { status: string }) {
  const done = status === "done";
  return (
    <View style={[styles.statusChip, done && styles.statusChipDone]}>
      <Text style={[styles.statusChipText, done && styles.statusChipTextDone]}>
        {STATUS_LABELS[status] ?? status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  list: { padding: 16, gap: 12 },
  emptyContainer: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  empty: { color: colors.grayText, fontSize: 14 },
  headerBox: { gap: 10, marginBottom: 14 },
  hint: { color: colors.grayText, fontSize: 13, lineHeight: 18 },
  newButton: {
    backgroundColor: colors.ink,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  newButtonText: { color: colors.white, fontSize: 15, fontWeight: "600" },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    padding: 14,
    gap: 4,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.ink, flex: 1 },
  cardMeta: { fontSize: 12, color: colors.grayText },
  statusChip: {
    backgroundColor: "#FBF0D9",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusChipDone: { backgroundColor: "#E4F8E9" },
  statusChipText: { fontSize: 11, fontWeight: "700", color: "#8A6D1D" },
  statusChipTextDone: { color: colors.green },
});
