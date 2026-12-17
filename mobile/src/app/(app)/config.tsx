import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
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
import { useAuth } from "@/lib/ctx";
import { colors } from "@/lib/theme";

export default function Config() {
  const { logout, authRequired } = useAuth();
  const [info, setInfo] = useState<Awaited<ReturnType<typeof api.appInfo>> | null>(null);
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<Awaited<ReturnType<typeof api.checkTokenHealth>> | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    api.appInfo().then(setInfo).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleCheckHealth() {
    setChecking(true);
    try {
      const result = await api.checkTokenHealth();
      setHealth(result);
    } catch (e) {
      Alert.alert("Erro ao checar contas", e instanceof ApiError ? e.message : String(e));
    } finally {
      setChecking(false);
    }
  }

  function handleLogout() {
    Alert.alert("Sair", "Deseja sair da sua sessão?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: () => logout() },
    ]);
  }

  function handleDeleteAll() {
    Alert.alert(
      "Apagar todos os dados",
      "Isso remove TODAS as contas conectadas e TODOS os posts da fila/histórico, sem volta. Tem certeza?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Apagar tudo",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await api.deleteAllData();
              Alert.alert("Pronto", "Todos os dados foram apagados.");
            } catch (e) {
              Alert.alert("Erro ao apagar", e instanceof ApiError ? e.message : String(e));
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Section title="Status do servidor">
        <Row label="Modelo de IA" value={info?.claude_model ?? "—"} />
        <Row label="IA configurada" value={info?.ai_configured ? "Sim" : "Não"} />
        <Row label="Suporte a HEIC" value={info?.heic_support ? "Sim" : "Não"} />
        <Row label="Senha de acesso" value={authRequired ? "Ativada" : "Desativada"} />
        <Row label="URL pública configurada" value={info?.public_base_url_set ? "Sim" : "Não"} />
      </Section>

      <Section title="Saúde das contas do Instagram">
        <TouchableOpacity style={styles.secondaryButton} onPress={handleCheckHealth} disabled={checking}>
          {checking ? (
            <ActivityIndicator color={colors.red} size="small" />
          ) : (
            <Text style={styles.secondaryButtonText}>Checar tokens agora</Text>
          )}
        </TouchableOpacity>
        {health ? (
          <View style={{ gap: 8, marginTop: 10 }}>
            {health.accounts.length === 0 ? (
              <Text style={styles.hint}>Nenhuma conta conectada.</Text>
            ) : (
              health.accounts.map((a) => (
                <View key={a.id} style={styles.healthRow}>
                  <Text style={styles.healthUser}>@{a.username || a.id}</Text>
                  <Text style={[styles.healthStatus, a.ok ? styles.healthOk : styles.healthBad]}>
                    {a.ok ? "OK" : a.error || "Erro"}
                  </Text>
                </View>
              ))
            )}
            {health.failed_posts_count > 0 ? (
              <Text style={styles.warn}>
                ⚠️ {health.failed_posts_count} post(s) pendente(s) com erro de publicação
                {health.has_permission_errors ? " (parece ser problema de permissão do token)." : "."}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Section>

      <Section title="Conta deste app">
        <TouchableOpacity style={styles.secondaryButton} onPress={handleLogout}>
          <Text style={styles.secondaryButtonText}>Sair (logout)</Text>
        </TouchableOpacity>
      </Section>

      <Section title="Zona de perigo">
        <TouchableOpacity
          style={[styles.dangerButton, deleting && styles.disabled]}
          onPress={handleDeleteAll}
          disabled={deleting}
        >
          {deleting ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Text style={styles.dangerButtonText}>Apagar todos os dados</Text>
          )}
        </TouchableOpacity>
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, gap: 18, paddingBottom: 40 },
  section: { gap: 8 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.grayText,
  },
  sectionBody: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    padding: 14,
    gap: 10,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowLabel: { fontSize: 13, color: colors.grayText },
  rowValue: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  hint: { fontSize: 13, color: colors.grayText },
  warn: { fontSize: 12, color: colors.redDark },
  healthRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  healthUser: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  healthStatus: { fontSize: 12, fontWeight: "700" },
  healthOk: { color: colors.green },
  healthBad: { color: colors.redDark },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryButtonText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  dangerButton: {
    backgroundColor: colors.redDark,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  dangerButtonText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  disabled: { opacity: 0.6 },
});
