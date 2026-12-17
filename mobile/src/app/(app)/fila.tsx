import { useCallback, useMemo, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, ApiError, type Post } from "@/lib/api";
import { useAccounts } from "@/lib/accounts";
import { colors } from "@/lib/theme";
import CalendarView from "@/components/CalendarView";
import DashboardView from "@/components/DashboardView";

type ViewMode = "pending" | "posted" | "calendar" | "dashboard";

export default function Fila() {
  const { accounts } = useAccounts();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("pending");

  const filtered = useMemo(
    () => posts.filter((p) => p.status === view),
    [posts, view],
  );

  const load = useCallback(async () => {
    try {
      const result = await api.listQueue();
      setPosts(result.posts.slice().reverse());
    } catch (e) {
      Alert.alert("Erro ao carregar a fila", e instanceof ApiError ? e.message : String(e));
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

  async function handleDelete(post: Post) {
    Alert.alert("Remover post", "Tem certeza que quer remover este post da fila?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          setBusyId(post.id);
          try {
            await api.deletePost(post.id);
            await load();
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  }

  async function handlePublishNow(post: Post) {
    setBusyId(post.id);
    try {
      await api.publishNow(post.id);
      await load();
    } catch (e) {
      Alert.alert("Erro ao publicar", e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  }

  function usernameFor(post: Post) {
    return accounts.find((a) => a.id === post.ig_account_id)?.username;
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  const switcher = (
    <View style={styles.filterRow}>
      {(
        [
          ["pending", "Pendentes"],
          ["posted", "Postados"],
          ["calendar", "Calendário"],
          ["dashboard", "Dashboard"],
        ] as [ViewMode, string][]
      ).map(([key, label]) => (
        <TouchableOpacity
          key={key}
          style={[styles.filterChip, view === key && styles.filterChipActive]}
          onPress={() => setView(key)}
        >
          <Text style={[styles.filterChipText, view === key && styles.filterChipTextActive]}>
            {label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  if (view === "calendar" || view === "dashboard") {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {switcher}
        {view === "calendar" ? <CalendarView posts={posts} /> : <DashboardView posts={posts} />}
      </ScrollView>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={filtered.length === 0 ? styles.emptyContainer : styles.list}
      data={filtered}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      ListHeaderComponent={switcher}
      ListEmptyComponent={
        <Text style={styles.empty}>
          {view === "pending" ? "Nenhum post pendente." : "Nenhum post postado ainda."}
        </Text>
      }
      renderItem={({ item }) => {
        const busy = busyId === item.id;
        const username = usernameFor(item);
        return (
          <View style={styles.card}>
            {item.media_kind === "video" ? (
              <View style={[styles.thumb, styles.videoThumb]}>
                <Ionicons name="videocam" size={28} color={colors.grayText} />
              </View>
            ) : (
              <Image source={{ uri: api.photoUrl(item.photo_path) }} style={styles.thumb} />
            )}
            <View style={styles.cardBody}>
              <View style={styles.cardHeader}>
                <StatusBadge status={item.status} />
                {username ? <Text style={styles.account}>@{username}</Text> : null}
              </View>
              <Text style={styles.caption} numberOfLines={2}>
                {item.caption || "(sem legenda)"}
              </Text>
              {item.location ? <Text style={styles.meta}>📍 {item.location}</Text> : null}
              {item.publish_error ? (
                <Text style={styles.error} numberOfLines={2}>
                  ⚠️ {item.publish_error}
                </Text>
              ) : null}
              {item.status === "pending" ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handlePublishNow(item)}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <Text style={styles.actionButtonText}>Publicar agora</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButtonSecondary}
                    onPress={() => router.push({ pathname: "/editar/[id]", params: { id: item.id } })}
                    disabled={busy}
                  >
                    <Text style={styles.actionButtonSecondaryText}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButtonSecondary}
                    onPress={() => handleDelete(item)}
                    disabled={busy}
                  >
                    <Text style={styles.actionButtonSecondaryText}>Remover</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </View>
        );
      }}
    />
  );
}

function StatusBadge({ status }: { status: string }) {
  const posted = status === "posted";
  return (
    <View style={[styles.statusBadge, posted && styles.statusBadgePosted]}>
      <Text style={[styles.statusBadgeText, posted && styles.statusBadgeTextPosted]}>
        {posted ? "Publicado" : "Pendente"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  list: { padding: 16, gap: 12 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  filterChipActive: { backgroundColor: colors.red, borderColor: colors.red },
  filterChipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  filterChipTextActive: { color: colors.white },
  emptyContainer: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  empty: { color: colors.grayText, fontSize: 14 },
  card: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    overflow: "hidden",
    marginBottom: 12,
  },
  thumb: { width: 96, height: 96, backgroundColor: colors.cream2 },
  videoThumb: { alignItems: "center", justifyContent: "center" },
  cardBody: { flex: 1, padding: 10, gap: 4 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  account: { fontSize: 11, color: colors.grayText, fontWeight: "600" },
  statusBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FBF0D9",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusBadgePosted: { backgroundColor: "#E4F8E9" },
  statusBadgeText: { fontSize: 11, fontWeight: "700", color: "#8A6D1D" },
  statusBadgeTextPosted: { color: colors.green },
  caption: { fontSize: 13, color: colors.ink },
  meta: { fontSize: 11, color: colors.grayText },
  error: { fontSize: 11, color: colors.redDark },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  actionButton: {
    backgroundColor: colors.red,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  actionButtonText: { color: colors.white, fontSize: 12, fontWeight: "700" },
  actionButtonSecondary: {
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  actionButtonSecondaryText: { color: colors.grayText, fontSize: 12, fontWeight: "600" },
});
