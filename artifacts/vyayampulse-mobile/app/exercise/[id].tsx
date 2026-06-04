import React from "react";
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, Platform,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useGetExercise } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import MuscleDiagram from "@/components/MuscleDiagram";

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: "#4ade80",
  intermediate: "#f59e0b",
  advanced: "#f04444",
};

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const { data: exercise, isLoading } = useGetExercise(id!);
  const s = makeStyles(colors);

  if (isLoading || !exercise) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ padding: 16, paddingBottom: Platform.OS === "web" ? 50 : 32 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={s.name}>{exercise.name}</Text>
      <Text style={s.category}>{exercise.categoryName?.toUpperCase()}</Text>

      {/* Stats row */}
      <View style={s.statsRow}>
        <View style={s.stat}>
          <Text style={s.statVal}>{exercise.defaultSets}</Text>
          <Text style={s.statLabel}>SETS</Text>
        </View>
        <View style={s.stat}>
          <Text style={s.statVal}>{exercise.defaultReps}</Text>
          <Text style={s.statLabel}>REPS</Text>
        </View>
        <View style={s.stat}>
          <Text style={s.statVal}>{exercise.defaultRestSeconds}s</Text>
          <Text style={s.statLabel}>REST</Text>
        </View>
        <View style={s.stat}>
          <Text style={[s.statVal, { color: DIFFICULTY_COLOR[exercise.difficulty] ?? colors.foreground }]}>
            {exercise.difficulty.charAt(0).toUpperCase() + exercise.difficulty.slice(1)}
          </Text>
          <Text style={s.statLabel}>LEVEL</Text>
        </View>
      </View>

      {/* Description */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Description</Text>
        <Text style={s.cardBody}>{exercise.description}</Text>
      </View>

      {/* Muscle impact diagram */}
      {exercise.muscleGroups.length > 0 && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Muscles Worked</Text>
          <View style={s.diagramWrap}>
            <MuscleDiagram muscleGroups={exercise.muscleGroups} />
          </View>
          <View style={s.badgeRow}>
            {exercise.muscleGroups.map(m => (
              <View key={m} style={s.badge}>
                <Text style={s.badgeText}>{m}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Equipment & flags */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Equipment</Text>
        <Text style={s.cardBody}>{exercise.equipment}</Text>
        {exercise.isCompound && (
          <View style={[s.badge, { backgroundColor: colors.primary + "22", marginTop: 10 }]}>
            <Text style={[s.badgeText, { color: colors.primary }]}>COMPOUND MOVEMENT</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
    name: { fontSize: 26, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: -0.5, marginBottom: 4 },
    category: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.primary, letterSpacing: 2, marginBottom: 20 },
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
    stat: { flex: 1, backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 12, alignItems: "center", gap: 4 },
    statVal: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground },
    statLabel: { fontSize: 9, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 1 },
    card: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 12 },
    cardTitle: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 12 },
    cardBody: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground, lineHeight: 22 },
    diagramWrap: { alignItems: "center", marginBottom: 12 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 4 },
    badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
  });
}
