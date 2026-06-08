import React from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useListSessions, useRepeatSession, getListSessionsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";

export default function HistoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { data: sessions, isLoading, refetch, isRefetching } = useListSessions();
  const queryClient = useQueryClient();
  const repeatSession = useRepeatSession();

  const handleRepeat = (id: string) => {
    repeatSession.mutate({ id }, {
      onSuccess: (newSession) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        router.push(`/session/${newSession.id}`);
      },
    });
  };

  const insets = useSafeAreaInsets();
  const s = makeStyles(colors);
  const allSessions = sessions ?? [];
  const activeSessions = allSessions.filter(s => !s.completedAt);
  const completed = allSessions.filter(s => s.completedAt);

  return (
    <View style={[s.safeArea, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Text style={s.title}>History</Text>
        <Text style={s.count}>{allSessions.length} sessions</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={[...activeSessions, ...completed]}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 114 : 90, paddingHorizontal: 16 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="time-outline" size={48} color={colors.muted} />
              <Text style={s.emptyText}>No sessions yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isActive = !item.completedAt;
            const cats = [...new Set((item.exercises ?? []).map(e => e.exercise.categoryName).filter(Boolean))];
            const name = (!item.name || item.name === "Empty Session")
              ? format(new Date(item.startedAt), "EEE, MMM d")
              : item.name;
            return (
              <View style={[s.card, isActive && s.activeCard]}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => router.push(`/session/${item.id}`)} activeOpacity={0.75}>
                  <Text style={s.cardDate}>{format(new Date(item.startedAt), "EEEE, MMM d")}</Text>
                  <Text style={s.cardName}>{name}</Text>
                  {isActive && <Text style={s.activeLabel}>IN PROGRESS</Text>}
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
                </TouchableOpacity>
                <View style={{ alignItems: "center", gap: 10 }}>
                  {!isActive && (
                    <TouchableOpacity style={s.repeatBtn} onPress={() => handleRepeat(item.id)} activeOpacity={0.7}>
                      <Ionicons name="refresh" size={11} color="#09090f" />
                      <Text style={s.repeatBtnText}>REPEAT</Text>
                    </TouchableOpacity>
                  )}
                  <Ionicons name="chevron-forward" size={20} color={colors.muted} />
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, marginTop: Platform.OS === "web" ? 20 : 8 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },
    count: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    empty: { alignItems: "center", paddingTop: 80, gap: 12 },
    emptyText: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    card: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 12 },
    activeCard: { borderColor: "#f59e0b40", backgroundColor: "#f59e0b08" },
    activeLabel: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#f59e0b", letterSpacing: 2, marginTop: 3 },
    cardDate: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, textTransform: "uppercase" },
    cardName: { fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 2 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 4 },
    badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
    exerciseCount: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.mutedForeground, marginTop: 6 },
    repeatBtn: { backgroundColor: colors.primary, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 4 },
    repeatBtnText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#09090f", letterSpacing: 1.5 },
  });
}
