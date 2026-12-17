import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { type Post } from "@/lib/api";
import { colors } from "@/lib/theme";

const TYPE_COLORS: Record<string, string> = {
  feed: colors.red,
  story: colors.mutedPurple,
  carousel: colors.yellow,
};
const TYPE_LABELS: Record<string, string> = {
  feed: "Feed",
  story: "Story",
  carousel: "Carrossel",
};

export default function DashboardView({ posts }: { posts: Post[] }) {
  const nowYear = new Date().getFullYear();
  const nowMonth = new Date().getMonth();
  const daysInMonth = new Date(nowYear, nowMonth + 1, 0).getDate();

  const monthPosts = useMemo(
    () =>
      posts.filter((p) => {
        const d = new Date(p.schedule_date || p.created_at);
        return !Number.isNaN(d.getTime()) && d.getFullYear() === nowYear && d.getMonth() === nowMonth;
      }),
    [posts, nowYear, nowMonth],
  );

  const byType = useMemo(() => {
    const counts: Record<string, number> = { feed: 0, story: 0, carousel: 0 };
    for (const p of monthPosts) counts[p.post_type] = (counts[p.post_type] ?? 0) + 1;
    return counts;
  }, [monthPosts]);

  const totalMonth = monthPosts.length;
  const pendingCount = monthPosts.filter((p) => p.status === "pending").length;
  const postedCount = monthPosts.filter((p) => p.status === "posted").length;
  const errorCount = monthPosts.filter((p) => !!p.publish_error).length;

  const byDay = useMemo(() => {
    const arr = new Array(daysInMonth).fill(0);
    for (const p of monthPosts) {
      const d = new Date(p.schedule_date || p.created_at);
      if (!Number.isNaN(d.getTime())) arr[d.getDate() - 1] += 1;
    }
    return arr;
  }, [monthPosts, daysInMonth]);
  const maxDay = Math.max(1, ...byDay);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Estatísticas do mês</Text>
      <View style={styles.statsRow}>
        <StatCard label="Total" value={totalMonth} />
        <StatCard label="Pendentes" value={pendingCount} />
        <StatCard label="Publicados" value={postedCount} />
        <StatCard label="Com erro" value={errorCount} tone="error" />
      </View>

      <Text style={styles.sectionTitle}>Por tipo</Text>
      <View style={styles.pieRow}>
        <DonutChart counts={byType} />
        <View style={styles.pieLegend}>
          {Object.entries(byType).map(([type, count]) => (
            <View key={type} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: TYPE_COLORS[type] }]} />
              <Text style={styles.legendText}>
                {TYPE_LABELS[type]}: {count}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.sectionTitle}>Posts por dia</Text>
      <View style={styles.barChart}>
        {byDay.map((count, i) => (
          <View key={i} style={styles.barColumn}>
            <View
              style={[
                styles.bar,
                { height: Math.max(2, (count / maxDay) * 70), backgroundColor: count > 0 ? colors.red : colors.cream2 },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.barAxisRow}>
        <Text style={styles.axisText}>1</Text>
        <Text style={styles.axisText}>{daysInMonth}</Text>
      </View>
    </View>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "error" }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, tone === "error" && { color: colors.redDark }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DonutChart({ counts }: { counts: Record<string, number> }) {
  const size = 110;
  const radius = 42;
  const stroke = 18;
  const circumference = 2 * Math.PI * radius;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  let offsetAcc = 0;
  const segments = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([type, count]) => {
      const fraction = total > 0 ? count / total : 0;
      const dash = fraction * circumference;
      const segment = {
        type,
        dash,
        gap: circumference - dash,
        offset: -offsetAcc,
      };
      offsetAcc += dash;
      return segment;
    });

  return (
    <Svg width={size} height={size}>
      <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
        {total === 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.cream2}
            strokeWidth={stroke}
            fill="none"
          />
        ) : (
          segments.map((s) => (
            <Circle
              key={s.type}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={TYPE_COLORS[s.type]}
              strokeWidth={stroke}
              strokeDasharray={`${s.dash} ${s.gap}`}
              strokeDashoffset={s.offset}
              fill="none"
            />
          ))
        )}
      </G>
    </Svg>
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
    gap: 4,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.grayText,
    marginTop: 14,
    marginBottom: 8,
  },
  statsRow: { flexDirection: "row", gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: colors.cream,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  statValue: { fontSize: 18, fontWeight: "800", color: colors.ink },
  statLabel: { fontSize: 10, color: colors.grayText, marginTop: 2 },
  pieRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  pieLegend: { gap: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, color: colors.ink },
  barChart: { flexDirection: "row", alignItems: "flex-end", height: 76, gap: 1 },
  barColumn: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  bar: { width: "70%", borderRadius: 2 },
  barAxisRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  axisText: { fontSize: 10, color: colors.grayText },
});
