import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import { api, ApiError, type IgAccount } from "@/lib/api";
import { useAccounts } from "@/lib/accounts";
import { colors } from "@/lib/theme";

export default function Contas() {
  const { loading, accounts, selectedAccountId, selectAccount, refresh } = useAccounts();
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [igUserId, setIgUserId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [connectingOAuth, setConnectingOAuth] = useState(false);

  async function handleConnectOAuth() {
    setConnectingOAuth(true);
    try {
      const { url } = await api.connectAccountUrl();
      await WebBrowser.openBrowserAsync(url);
      // ao voltar do navegador, a conta ja foi salva no servidor (se autorizada)
      await refresh();
    } catch (e) {
      Alert.alert("Erro ao conectar", e instanceof ApiError ? e.message : String(e));
    } finally {
      setConnectingOAuth(false);
    }
  }

  async function handleConnect() {
    if (!igUserId.trim() || !accessToken.trim()) return;
    setConnecting(true);
    try {
      const result = await api.connectAccount(igUserId.trim(), accessToken.trim());
      await refresh();
      selectAccount(result.account.id);
      setIgUserId("");
      setAccessToken("");
      setShowForm(false);
      Alert.alert("Conectado", `Conta @${result.username} conectada com sucesso.`);
    } catch (e) {
      Alert.alert("Erro ao conectar", e instanceof ApiError ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }

  function handleDisconnect(account: IgAccount) {
    Alert.alert("Desconectar conta", `Remover @${account.username || account.ig_user_id}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          await api.disconnectAccount(account.id);
          await refresh();
        },
      },
    ]);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await refresh().finally(() => setRefreshing(false));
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
      contentContainerStyle={styles.list}
      data={accounts}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      ListHeaderComponent={
        <Text style={styles.hint}>
          Escolha com qual conta do Instagram você está postando agora. Cada pessoa pode usar o
          perfil que quiser — a escolha fica salva neste aparelho.
        </Text>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>Nenhuma conta do Instagram conectada ainda.</Text>
      }
      renderItem={({ item }) => {
        const active = item.id === selectedAccountId;
        return (
          <TouchableOpacity
            style={[styles.card, active && styles.cardActive]}
            onPress={() => selectAccount(item.id)}
            onLongPress={() => handleDisconnect(item)}
          >
            {item.profile_picture_url ? (
              <Image source={{ uri: item.profile_picture_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]} />
            )}
            <View style={styles.cardInfo}>
              <Text style={styles.username}>@{item.username || item.ig_user_id}</Text>
              {item.is_default ? <Text style={styles.badge}>Padrão</Text> : null}
            </View>
            {active ? <Text style={styles.activeMark}>✓ Postando como esta</Text> : null}
          </TouchableOpacity>
        );
      }}
      ListFooterComponent={
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.connectButton, connectingOAuth && styles.connectButtonDisabled]}
            onPress={handleConnectOAuth}
            disabled={connectingOAuth}
          >
            {connectingOAuth ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.connectButtonText}>+ Conectar com Instagram</Text>
            )}
          </TouchableOpacity>
          <Text style={styles.longPressHint}>
            Abre o login oficial da Meta. Depois de autorizar, feche a aba e puxe a lista pra
            baixo pra atualizar.
          </Text>

          {!showForm ? (
            <TouchableOpacity onPress={() => setShowForm(true)}>
              <Text style={styles.advancedLink}>Conectar colando o token manualmente</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.form}>
              <Text style={styles.formTitle}>Conectar com token manual</Text>
              <Text style={styles.formHint}>
                Gere o token em developers.facebook.com → Graph API Explorer, com as permissões
                instagram_basic, instagram_content_publish, pages_show_list e business_management.
                Pegue o ID da conta Instagram ali mesmo (ou via GET /me/accounts).
              </Text>
              <TextInput
                value={igUserId}
                onChangeText={setIgUserId}
                placeholder="ID da conta Instagram"
                placeholderTextColor={colors.grayText}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <TextInput
                value={accessToken}
                onChangeText={setAccessToken}
                placeholder="Token de acesso"
                placeholderTextColor={colors.grayText}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                style={styles.input}
              />
              <View style={styles.formActions}>
                <TouchableOpacity
                  style={styles.formCancel}
                  onPress={() => {
                    setShowForm(false);
                    setIgUserId("");
                    setAccessToken("");
                  }}
                >
                  <Text style={styles.formCancelText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.connectButton,
                    styles.formSubmit,
                    (!igUserId.trim() || !accessToken.trim() || connecting) && styles.connectButtonDisabled,
                  ]}
                  onPress={handleConnect}
                  disabled={!igUserId.trim() || !accessToken.trim() || connecting}
                >
                  {connecting ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={styles.connectButtonText}>Conectar e validar</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
          <Text style={styles.longPressHint}>Toque e mantenha pressionado para remover uma conta.</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream },
  list: { padding: 16, gap: 12 },
  hint: { color: colors.grayText, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  empty: { textAlign: "center", color: colors.grayText, fontSize: 14, marginVertical: 24 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    gap: 12,
  },
  cardActive: { borderColor: colors.red, borderWidth: 2 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cream2 },
  avatarFallback: {},
  cardInfo: { flex: 1, gap: 2 },
  username: { fontSize: 15, fontWeight: "600", color: colors.ink },
  badge: { fontSize: 11, color: colors.grayText },
  activeMark: { fontSize: 12, color: colors.red, fontWeight: "600" },
  footer: { gap: 10, marginTop: 4 },
  connectButton: {
    backgroundColor: colors.ink,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  connectButtonDisabled: { opacity: 0.5 },
  connectButtonText: { color: colors.white, fontSize: 15, fontWeight: "600" },
  form: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    padding: 14,
    gap: 10,
  },
  formTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  formHint: { fontSize: 12, color: colors.grayText, lineHeight: 17 },
  input: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.ink,
  },
  formActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  formCancel: { flex: 1, alignItems: "center", justifyContent: "center" },
  formCancelText: { color: colors.grayText, fontSize: 14, fontWeight: "600" },
  formSubmit: { flex: 2 },
  longPressHint: { textAlign: "center", color: colors.grayText, fontSize: 11 },
  advancedLink: {
    textAlign: "center",
    color: colors.grayText,
    fontSize: 12,
    textDecorationLine: "underline",
  },
});
