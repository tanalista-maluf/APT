import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { colors } from "@/lib/theme";
import Field, { inputStyle } from "@/components/Field";

export default function ScheduleField({
  later,
  setLater,
  date,
  setDate,
  showPicker,
  setShowPicker,
}: {
  later: boolean;
  setLater: (v: boolean) => void;
  date: Date;
  setDate: (d: Date) => void;
  showPicker: boolean;
  setShowPicker: (v: boolean) => void;
}) {
  return (
    <Field label="Agendamento">
      <View style={styles.scheduleRow}>
        <TouchableOpacity
          style={[styles.chip, !later && styles.chipActive]}
          onPress={() => setLater(false)}
        >
          <Text style={[styles.chipText, !later && styles.chipTextActive]}>Publicar agora</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.chip, later && styles.chipActive]}
          onPress={() => setLater(true)}
        >
          <Text style={[styles.chipText, later && styles.chipTextActive]}>Agendar</Text>
        </TouchableOpacity>
      </View>
      {later ? (
        <>
          <TouchableOpacity style={inputStyle} onPress={() => setShowPicker(true)}>
            <Text style={{ color: colors.ink, fontSize: 15 }}>{date.toLocaleString("pt-BR")}</Text>
          </TouchableOpacity>
          {showPicker ? (
            <DateTimePicker
              value={date}
              mode="datetime"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(_, selected) => {
                setShowPicker(Platform.OS === "ios");
                if (selected) setDate(selected);
              }}
            />
          ) : null}
        </>
      ) : null}
    </Field>
  );
}

const styles = StyleSheet.create({
  scheduleRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.grayBorder,
  },
  chipActive: { backgroundColor: colors.red, borderColor: colors.red },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: colors.white },
});
