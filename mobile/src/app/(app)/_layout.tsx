import { Redirect, Tabs } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/ctx";
import { AccountsProvider } from "@/lib/accounts";
import { colors } from "@/lib/theme";

export default function AppLayout() {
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

  return (
    <AccountsProvider>
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.cream },
          headerTitleStyle: { color: colors.ink },
          tabBarActiveTintColor: colors.red,
          tabBarInactiveTintColor: colors.grayText,
          tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.grayBorder },
        }}
      >
        <Tabs.Screen
          name="novo"
          options={{
            title: "Novo post",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="add-circle" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="fila"
          options={{
            title: "Fila",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="list" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="contas"
          options={{
            title: "Contas",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-circle" color={color as string} size={size} />
            ),
          }}
        />
      </Tabs>
    </AccountsProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.cream,
  },
});
