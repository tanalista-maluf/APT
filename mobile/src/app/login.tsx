import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
} from "react-native";
import { Redirect } from "expo-router";
import { useAuth, ApiError } from "@/lib/ctx";
import { colors } from "@/lib/theme";

export default function Login() {
  const { authenticated, login } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (authenticated) {
    return <Redirect href="/(app)/novo" />;
  }

  async function handleSubmit() {
    if (!password || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await login(password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível entrar.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Image
        source={require("@/assets/icon.png")}
        style={styles.icon}
        resizeMode="contain"
      />
      <Text style={styles.title}>AutoPost Tabajara!</Text>
      <Text style={styles.subtitle}>Senha de acesso</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Senha"
        placeholderTextColor={colors.grayText}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
        onSubmitEditing={handleSubmit}
        returnKeyType="go"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity
        style={[styles.button, (!password || submitting) && styles.buttonDisabled]}
        onPress={handleSubmit}
        disabled={!password || submitting}
      >
        {submitting ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>Entrar</Text>
        )}
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  icon: {
    width: 88,
    height: 88,
    borderRadius: 20,
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.ink,
  },
  subtitle: {
    fontSize: 15,
    color: colors.grayText,
    marginBottom: 8,
  },
  input: {
    width: "100%",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.ink,
  },
  error: {
    color: colors.redDark,
    fontSize: 14,
  },
  button: {
    width: "100%",
    backgroundColor: colors.red,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "600",
  },
});
