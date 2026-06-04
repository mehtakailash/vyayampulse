import React from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useListSessions } from "@workspace/api-client-react";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { data: sessions, isLoading, refetch, isRefetching } = useListSessions();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const s = makeStyles(colors);

  const completed = (sessions ?? []).filter(s => s.completedAt);

  return (
    <View style={[s.container, { paddingTop: topPad }]}>
      <View style={s.header}>
        <Text style={s.title}>History</Text>
        <Text style={s.count}>{completed.length} sessions</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={completed}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 114 : 90, paddingHorizontal: 16 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="time-outline" size={48} color={colors.muted} />
              <Text style={s.emptyText}>No completed workouts yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const cats = [...new Set((item.exercises ?? []).map(e => e.exercise.categoryName).filter(Boolean))];
            const name = (!item.name || item.name === "Empty Session")
              ? format(new Date(item.startedAt), "EEE, MMM d")
              : item.name;
            return (
              <TouchableOpacity
                style={s.card}
                onPress={() => router.push(`/session/${item.id}`)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.cardDate}>{format(new Date(item.startedAt), "EEEE, MMM d")}</Text>
                  <Text style={s.cardName}>{name}</Text>
                  {cats.length > 0 && (
                    <View style={s.badgeRow}>
                      {cats.slice(0, 4).map(cat => (
                        <View key={cat} style={s.badge}>
                          <Text style={s.badgeText}>{cat}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  {(item.exercises ?? []).length > 0 && (
                    <Text style={s.exerciseCount}>
                      {(item.exercises ?? []).length} exercises
                      {item.totalDurationMinutes != null ? ` · ${item.totalDurationMinutes} min` : ""}
                    </Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.5 },
    count: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    empty: { alignItems: "center", paddingTop: 80, gap: 12 },
    emptyText: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    card: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 12 },
    cardDate: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, letterSpacing: 1, textTransform: "uppercase" },
    cardName: { fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.3, marginTop: 2 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 },
    exerciseCount: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.mutedForeground, marginTop: 6 },
  });
}
