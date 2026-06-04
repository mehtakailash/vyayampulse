import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  useCreateSession, useListWorkouts, useListSessions,
  addExerciseToSession, getListSessionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";

type Section = "workouts" | "history" | null;

export default function NewWorkoutScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const createSession = useCreateSession();
  const { data: workouts, isLoading: loadingWorkouts } = useListWorkouts();
  const { data: sessions, isLoading: loadingSessions } = useListSessions();
  const [startingId, setStartingId] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<Section>(null);

  const completedSessions = (sessions ?? []).filter(s => s.completedAt);
  const isLoading = loadingWorkouts || loadingSessions;

  const toggle = (s: Section) => setOpenSection(prev => prev === s ? null : s);

  const startEmpty = () => {
    setStartingId("__empty__");
    createSession.mutate({ data: {} }, {
      onSuccess: (s) => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        router.replace(`/session/${s.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  const startWorkout = (workoutId: string) => {
    setStartingId(workoutId);
    createSession.mutate({ data: { workoutId } }, {
      onSuccess: (s) => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        router.replace(`/session/${s.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  const repeatSession = async (pastId: string, exercises: any[]) => {
    setStartingId(pastId);
    createSession.mutate({ data: {} }, {
      onSuccess: async (newSession) => {
        for (const pe of exercises) {
          try {
            await addExerciseToSession(newSession.id, {
              exerciseId: pe.exercise.id,
              plannedSets: pe.plannedSets || pe.exercise.defaultSets,
              plannedReps: pe.plannedReps || pe.exercise.defaultReps,
              restSeconds: pe.restSeconds || pe.exercise.defaultRestSeconds,
            });
          } catch { /* skip */ }
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        router.replace(`/session/${newSession.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  const s = makeStyles(colors);

  if (isLoading) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Saved Workouts */}
      {(workouts?.length ?? 0) > 0 && (
        <View style={s.section}>
          <TouchableOpacity style={s.sectionHeader} onPress={() => toggle("workouts")}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <MaterialCommunityIcons name="dumbbell" size={18} color={colors.primary} />
              <Text style={s.sectionTitle}>SAVED WORKOUTS</Text>
              <View style={s.countBadge}>
                <Text style={s.countText}>{workouts!.length}</Text>
              </View>
            </View>
            <Ionicons
              name={openSection === "workouts" ? "chevron-up" : "chevron-down"}
              size={20} color={colors.mutedForeground}
            />
          </TouchableOpacity>
          {openSection === "workouts" && (
            <View style={s.sectionBody}>
              {workouts!.map(w => {
                const cats = [...new Set(w.exercises.map(e => e.exercise.categoryName).filter(Boolean))];
                const isStarting = startingId === w.id;
                return (
                  <View key={w.id} style={s.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemName}>{w.name}</Text>
                      <Text style={s.itemMeta}>{w.exercises.length} exercises</Text>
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
                    <TouchableOpacity
                      style={[s.actionBtn, isStarting && s.btnDisabled]}
                      onPress={() => startWorkout(w.id)}
                      disabled={!!startingId}
                    >
                      {isStarting
                        ? <ActivityIndicator size="small" color={colors.primaryForeground} />
                        : <Ionicons name="play" size={18} color={colors.primaryForeground} />}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* Past Sessions */}
      {completedSessions.length > 0 && (
        <View style={s.section}>
          <TouchableOpacity style={s.sectionHeader} onPress={() => toggle("history")}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="time" size={18} color={colors.primary} />
              <Text style={s.sectionTitle}>REPEAT PAST SESSION</Text>
              <View style={s.countBadge}>
                <Text style={s.countText}>{completedSessions.length}</Text>
              </View>
            </View>
            <Ionicons
              name={openSection === "history" ? "chevron-up" : "chevron-down"}
              size={20} color={colors.mutedForeground}
            />
          </TouchableOpacity>
          {openSection === "history" && (
            <View style={s.sectionBody}>
              {completedSessions.slice(0, 10).map(session => {
                const cats = [...new Set((session.exercises ?? []).map(e => e.exercise.categoryName).filter(Boolean))];
                const isStarting = startingId === session.id;
                const name = (!session.name || session.name === "Empty Session")
                  ? format(new Date(session.startedAt), "EEE, MMM d")
                  : session.name;
                return (
                  <View key={session.id} style={s.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemName}>{name}</Text>
                      <Text style={s.itemMeta}>
                        {(session.exercises ?? []).length} exercises
                        {session.totalDurationMinutes ? ` · ${session.totalDurationMinutes} min` : ""}
                      </Text>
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
                    <TouchableOpacity
                      style={[s.outlineBtn, isStarting && s.btnDisabled]}
                      onPress={() => repeatSession(session.id, session.exercises ?? [])}
                      disabled={!!startingId}
                    >
                      {isStarting
                        ? <ActivityIndicator size="small" color={colors.primary} />
                        : <Ionicons name="refresh" size={18} color={colors.primary} />}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* Start Empty */}
      <TouchableOpacity
        style={[s.emptyBtn, !!startingId && s.btnDisabled]}
        onPress={startEmpty}
        disabled={!!startingId}
      >
        {startingId === "__empty__"
          ? <ActivityIndicator size="small" color={colors.mutedForeground} />
          : <Ionicons name="add" size={22} color={colors.mutedForeground} />}
        <Text style={s.emptyBtnText}>Start Empty Workout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
    section: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, marginBottom: 12, overflow: "hidden" },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
    sectionTitle: { fontSize: 12, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: 2 },
    countBadge: { backgroundColor: colors.secondary, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
    countText: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.mutedForeground },
    sectionBody: { borderTopWidth: 1, borderTopColor: colors.border },
    itemRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
    itemName: { fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.3 },
    itemMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 },
    actionBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    outlineBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    emptyBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 54, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed", marginTop: 4 },
    emptyBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1 },
    btnDisabled: { opacity: 0.4 },
  });
}
