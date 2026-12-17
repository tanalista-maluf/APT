import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/lib/theme";

export default function Field({
  label,
  action,
  children,
}: {
  label: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export const inputStyle = {
  backgroundColor: colors.white,
  borderWidth: 1 as const,
  borderColor: colors.grayBorder,
  borderRadius: 12,
  paddingHorizontal: 14,
  paddingVertical: 12,
  fontSize: 15,
  color: colors.ink,
};

const styles = StyleSheet.create({
  field: { gap: 6 },
  fieldHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.grayText },
});
