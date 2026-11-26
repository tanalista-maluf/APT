import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "@/lib/ctx";
import { colors } from "@/lib/theme";

export default function Index() {
  const { loading, authRequired, authenticated } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} size="large" />
      </View>
    );
  }

  if (authRequired && !authenticated) {
    return <Redirect href="/login" />;
  }

  return <Redirect href="/(app)/novo" />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.cream,
  },
});
