import { useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { type Post } from "@/lib/api";
import { colors } from "@/lib/theme";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];
const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function typeColor(postType: string) {
  if (postType === "story") return colors.mutedPurple;
  if (postType === "carousel") return colors.yellow;
  return colors.red;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function CalendarView({ posts }: { posts: Post[] }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const postsByDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const post of posts) {
      const date = new Date(post.schedule_date);
      if (Number.isNaN(date.getTime())) continue;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    return map;
  }, [posts]);

  const weeks = useMemo(() => {
    const firstDay = month.getDay();
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(month.getFullYear(), month.getMonth(), d));
    while (cells.length % 7 !== 0) cells.push(null);
    const out: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [month]);

  const today = new Date();
  const selectedPosts = selectedDay
    ? postsByDay.get(`${selectedDay.getFullYear()}-${selectedDay.getMonth()}-${selectedDay.getDate()}`) ?? []
    : [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {MONTH_NAMES[month.getMonth()]} {month.getFullYear()}
        </Text>
        <TouchableOpacity
          onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.ink} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.weekdayText}>
            {w}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.weekRow}>
          {week.map((day, di) => {
            if (!day) return <View key={di} style={styles.dayCell} />;
            const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
            const dayPosts = postsByDay.get(key) ?? [];
            const isToday = sameDay(day, today);
            const isSelected = selectedDay && sameDay(day, selectedDay);
            return (
              <TouchableOpacity
                key={di}
                style={[
                  styles.dayCell,
                  isToday && styles.dayCellToday,
                  isSelected && styles.dayCellSelected,
                ]}
                onPress={() => setSelectedDay(isSelected ? null : day)}
              >
                <Text style={[styles.dayText, isSelected && styles.dayTextSelected]}>{day.getDate()}</Text>
                <View style={styles.dotsRow}>
                  {dayPosts.slice(0, 3).map((p, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: typeColor(p.post_type) }]} />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        <LegendItem color={colors.red} label="Feed" />
        <LegendItem color={colors.mutedPurple} label="Story" />
        <LegendItem color={colors.yellow} label="Carrossel" />
      </View>

      {selectedDay ? (
        <View style={styles.selectedBox}>
          <Text style={styles.selectedTitle}>
            {selectedDay.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" })}
          </Text>
          {selectedPosts.length === 0 ? (
            <Text style={styles.selectedEmpty}>Nenhum post agendado nesse dia.</Text>
          ) : (
            selectedPosts.map((p) => (
              <View key={p.id} style={styles.selectedPostRow}>
                <View style={[styles.dot, { backgroundColor: typeColor(p.post_type) }]} />
                <Text style={styles.selectedPostText} numberOfLines={1}>
                  {p.caption || "(sem legenda)"}
                </Text>
                <Text style={styles.selectedPostStatus}>{p.status === "posted" ? "✓" : "…"}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.grayBorder,
    padding: 14,
    marginBottom: 12,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  headerTitle: { fontSize: 15, fontWeight: "700", color: colors.ink, textTransform: "capitalize" },
  weekdayRow: { flexDirection: "row" },
  weekdayText: { flex: 1, textAlign: "center", fontSize: 11, color: colors.grayText, fontWeight: "600" },
  weekRow: { flexDirection: "row" },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    margin: 1,
    borderRadius: 8,
  },
  dayCellToday: { backgroundColor: colors.cream2 },
  dayCellSelected: { backgroundColor: colors.red },
  dayText: { fontSize: 13, color: colors.ink },
  dayTextSelected: { color: colors.white, fontWeight: "700" },
  dotsRow: { flexDirection: "row", gap: 2, marginTop: 2, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  legend: { flexDirection: "row", gap: 14, marginTop: 10, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendText: { fontSize: 11, color: colors.grayText },
  selectedBox: { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.grayBorder, paddingTop: 10, gap: 6 },
  selectedTitle: { fontSize: 13, fontWeight: "700", color: colors.ink, textTransform: "capitalize" },
  selectedEmpty: { fontSize: 12, color: colors.grayText },
  selectedPostRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  selectedPostText: { flex: 1, fontSize: 12, color: colors.ink },
  selectedPostStatus: { fontSize: 12, color: colors.grayText },
});
