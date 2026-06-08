import React from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useListSessions, useGetCurrentAuthUser, useRepeatSession, getListSessionsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useWeightUnit } from "@/hooks/useWeightUnit";

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const { data: auth } = useGetCurrentAuthUser();
  const { data: sessions, isLoading, refetch, isRefetching } = useListSessions();
  const { unit, toggle } = useWeightUnit();

  const activeSessions = (sessions ?? []).filter(s => !s.completedAt);
  const completedSessions = (sessions ?? []).filter(s => s.completedAt);
  const recentSessions = completedSessions.slice(0, 5);
  const isGuest = !auth?.user;

  const queryClient = useQueryClient();
  const repeatSession = useRepeatSession();

  const handleRepeat = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    repeatSession.mutate({ id }, {
      onSuccess: (newSession) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        router.push(`/session/${newSession.id}`);
      },
    });
  };

  const handleStartWorkout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/new-workout");
  };

  const insets = useSafeAreaInsets();
  const s = makeStyles(colors);

  return (
    <View style={[s.safeArea, { paddingTop: insets.top }]}>
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
        }
      >
        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.brandText}>
              Vyayam<Text style={{ color: colors.primary }}>Pulse</Text>
            </Text>
            {!isGuest && auth?.user?.isAdmin && (
              <View style={s.adminBadge}>
                <Ionicons name="shield-checkmark" size={11} color="#09090f" />
                <Text style={s.adminBadgeText}>ADMIN</Text>
              </View>
            )}
            <Text style={s.subText}>
              {isGuest ? "GUEST MODE" : `WELCOME BACK, ${(auth?.user?.username ?? "").toUpperCase()}`}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TouchableOpacity style={s.unitToggle} onPress={toggle} activeOpacity={0.7}>
              <Text style={[s.unitToggleText, unit === "kg" && s.unitActive]}>KG</Text>
              <Text style={s.unitSep}>|</Text>
              <Text style={[s.unitToggleText, unit === "lbs" && s.unitActive]}>LBS</Text>
            </TouchableOpacity>
            <View style={s.avatarBox}>
              <Ionicons name="person" size={20} color={colors.mutedForeground} />
            </View>
          </View>
        </View>

        {/* Stats row */}
        <View style={s.statsRow}>
          <View style={[s.statCard, { flex: 1 }]}>
            <Ionicons name="flame" size={28} color={colors.primary} />
            <Text style={s.statNum}>0</Text>
            <Text style={s.statLabel}>Day Streak</Text>
          </View>
          <View style={[s.statCard, { flex: 1 }]}>
            <MaterialCommunityIcons name="dumbbell" size={28} color={colors.primary} />
            <Text style={s.statNum}>{completedSessions.length}</Text>
            <Text style={s.statLabel}>Workouts</Text>
          </View>
        </View>

        {/* CTA */}
        <TouchableOpacity style={s.ctaButton} onPress={handleStartWorkout} activeOpacity={0.8}>
          <Ionicons name="add" size={22} color={colors.primaryForeground} />
          <Text
            style={s.ctaText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            START NEW WORKOUT
          </Text>
        </TouchableOpacity>

        {/* In-progress sessions */}
        {!isLoading && activeSessions.length > 0 && (
          <>
            <Text style={s.sectionTitle}>In Progress</Text>
            {activeSessions.map(session => {
              const cats = [...new Set((session.exercises ?? []).map(e => e.exercise.categoryName).filter(Boolean))];
              const name = (!session.name || session.name === "Empty Session")
                ? format(new Date(session.startedAt), "EEE, MMM d")
                : session.name;
              return (
                <TouchableOpacity
                  key={session.id}
                  style={[s.sessionCard, s.activeCard]}
                  onPress={() => router.push(`/session/${session.id}`)}
                  activeOpacity={0.75}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.sessionName}>{name}</Text>
                    <Text style={s.activeLabel}>ACTIVE</Text>
                    {cats.length > 0 && (
                      <View style={s.badgeRow}>
                        {cats.slice(0, 3).map(cat => (
                          <View key={cat} style={s.badge}>
                            <Text style={s.badgeText}>{cat}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <View style={s.resumeBtn}>
                      <Text style={s.resumeBtnText}>RESUME</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}

        {/* Recent sessions */}
        <Text style={[s.sectionTitle, activeSessions.length > 0 && { marginTop: 16 }]}>Recent Sessions</Text>

        {isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
        ) : recentSessions.length === 0 ? (
          <View style={s.emptyCard}>
            <MaterialCommunityIcons name="dumbbell" size={40} color={colors.muted} />
            <Text style={s.emptyText}>No sessions yet</Text>
            <Text style={s.emptySubText}>Start a workout and it'll appear here</Text>
          </View>
        ) : (
          recentSessions.map(session => {
            const cats = [...new Set((session.exercises ?? []).map(e => e.exercise.categoryName).filter(Boolean))];
            const name = (!session.name || session.name === "Empty Session")
              ? format(new Date(session.startedAt), "EEE, MMM d")
              : session.name;
            return (
              <View key={session.id} style={s.sessionCard}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => router.push(`/session/${session.id}`)} activeOpacity={0.75}>
                  <Text style={s.sessionName}>{name}</Text>
                  {cats.length > 0 && (
                    <View style={s.badgeRow}>
                      {cats.slice(0, 3).map(cat => (
                        <View key={cat} style={s.badge}>
                          <Text style={s.badgeText}>{cat}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </TouchableOpacity>
                <View style={{ alignItems: "flex-end", gap: 8 }}>
                  <Text style={s.statusText}>{session.totalDurationMinutes != null ? `${session.totalDurationMinutes} min` : "DONE"}</Text>
                  <TouchableOpacity style={s.repeatBtn} onPress={() => handleRepeat(session.id)} activeOpacity={0.7}>
                    <Ionicons name="refresh" size={11} color="#09090f" />
                    <Text style={s.repeatBtnText}>REPEAT</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flex: 1,
      paddingHorizontal: 16,
    },
    content: {
      paddingTop: Platform.OS === "web" ? 20 : 16,
      paddingBottom: Platform.OS === "web" ? 114 : 100,
    },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
    brandText: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.5 },
    subText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, letterSpacing: 1.5, marginTop: 2 },
    avatarBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    unitToggle: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.card, borderRadius: 100, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 12 },
    unitToggleText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 1 },
    unitSep: { fontSize: 10, color: colors.border },
    unitActive: { color: colors.primary },
    statsRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
    statCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 16, alignItems: "center", gap: 4 },
    statNum: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },
    statLabel: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 1.5, textTransform: "uppercase" },
    ctaButton: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 28, paddingHorizontal: 16 },
    ctaText: { fontSize: 14, fontFamily: "Inter_700Bold", color: colors.primaryForeground, letterSpacing: 1.5, flexShrink: 1 },
    sectionTitle: { fontSize: 12, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12 },
    emptyCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed", padding: 32, alignItems: "center", gap: 8 },
    emptyText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
    emptySubText: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.muted, textAlign: "center" },
    adminBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.primary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start", marginBottom: 2 },
    adminBadgeText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#09090f", letterSpacing: 1.5, textTransform: "uppercase" },
    sessionCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
    activeCard: { borderColor: "#f59e0b40", backgroundColor: `#f59e0b08` },
    sessionName: { fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.5 },
    activeLabel: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#f59e0b", letterSpacing: 2, marginTop: 3 },
    resumeBtn: { backgroundColor: "#f59e0b", borderRadius: 6, paddingHorizontal: 12, paddingVertical: 6 },
    resumeBtnText: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#09090f", letterSpacing: 1.5 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 0.8, textTransform: "uppercase" },
    statusText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
    repeatBtn: { backgroundColor: colors.primary, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 4 },
    repeatBtnText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#09090f", letterSpacing: 1.5 },
  });
}
