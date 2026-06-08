import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, TextInput, Alert, FlatList, Modal, Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  useGetWorkout, useUpdateWorkout, useDeleteWorkout,
  useAddExerciseToWorkout, useRemoveExerciseFromWorkout,
  useCreateSession, useListExercises,
  getGetWorkoutQueryKey, getListWorkoutsQueryKey, getListSessionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import MuscleDiagram from "@/components/MuscleDiagram";

export default function WorkoutBuilderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();

  const { data: workout, isLoading } = useGetWorkout(id!, { query: { enabled: !!id, queryKey: getGetWorkoutQueryKey(id!) } });
  const { data: allExercises } = useListExercises();
  const updateWorkout = useUpdateWorkout();
  const deleteWorkout = useDeleteWorkout();
  const addExercise = useAddExerciseToWorkout();
  const removeExercise = useRemoveExerciseFromWorkout();
  const createSession = useCreateSession();

  const [name, setName] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => { if (workout) setName(workout.name); }, [workout]);

  const s = makeStyles(colors);

  if (isLoading || !workout) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  const addedIds = new Set(workout.exercises.map(we => we.exercise.id));
  const filteredExercises = (allExercises ?? []).filter(e =>
    !search || e.name.toLowerCase().includes(search.toLowerCase())
  );

  const saveName = () => {
    if (name.trim() && name !== workout.name) {
      updateWorkout.mutate({ id: id!, data: { name: name.trim() } }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) })
      });
    }
  };

  const handleDelete = () => {
    Alert.alert("Delete Workout?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive", onPress: () => {
          deleteWorkout.mutate({ id: id! }, {
            onSuccess: () => {
              queryClient.invalidateQueries({ queryKey: getListWorkoutsQueryKey() });
              router.back();
            }
          });
        }
      }
    ]);
  };

  const handleStart = () => {
    setStarting(true);
    createSession.mutate({ data: { workoutId: id! } }, {
      onSuccess: (s) => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        router.replace(`/session/${s.id}`);
      },
      onError: () => setStarting(false),
    });
  };

  return (
    <View style={s.container}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        {/* Name + delete */}
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
          <TextInput
            style={[s.nameInput, { flex: 1 }]}
            value={name}
            onChangeText={setName}
            onBlur={saveName}
            onSubmitEditing={saveName}
            returnKeyType="done"
            placeholderTextColor={colors.mutedForeground}
          />
          <TouchableOpacity style={s.deleteBtn} onPress={handleDelete}>
            <Ionicons name="trash" size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Exercises */}
        <Text style={s.sectionLabel}>
          EXERCISES <Text style={{ color: colors.primary }}>({workout.exercises.length})</Text>
        </Text>

        {workout.exercises.length > 0 && (() => {
          const allMuscles = [...new Set(workout.exercises.flatMap(e => e.exercise.muscleGroups))];
          return allMuscles.length > 0 ? (
            <View style={{ alignItems: "center", marginBottom: 20 }}>
              <MuscleDiagram muscleGroups={allMuscles} size="lg" />
            </View>
          ) : null;
        })()}

        {workout.exercises.length === 0 && (
          <View style={s.empty}>
            <MaterialCommunityIcons name="dumbbell" size={36} color={colors.muted} />
            <Text style={s.emptyText}>No exercises yet</Text>
          </View>
        )}

        {workout.exercises.map(we => (
          <View key={we.exerciseId} style={s.exerciseRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.exName}>{we.exercise.name}</Text>
              <Text style={s.exMeta}>{we.sets} sets × {we.reps} reps · {we.restSeconds}s rest</Text>
            </View>
            <TouchableOpacity
              onPress={() => removeExercise.mutate(
                { id: id!, exerciseId: we.exerciseId },
                { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) }) }
              )}
            >
              <Ionicons name="trash-outline" size={18} color={colors.muted} />
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity style={s.addBtn} onPress={() => setShowAdd(true)}>
          <Ionicons name="add" size={22} color={colors.mutedForeground} />
          <Text style={s.addBtnText}>ADD EXERCISE</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Start button */}
      <View style={[s.footer, { paddingBottom: Math.max(Platform.OS === "web" ? 34 : insets.bottom, 16) }]}>
        <TouchableOpacity
          style={[s.startBtn, (starting || workout.exercises.length === 0) && s.btnDisabled]}
          onPress={handleStart}
          disabled={starting || workout.exercises.length === 0}
        >
          {starting
            ? <ActivityIndicator color={colors.primaryForeground} />
            : <Ionicons name="play" size={20} color={colors.primaryForeground} />}
          <Text style={s.startText}>START WORKOUT</Text>
        </TouchableOpacity>
      </View>

      {/* Add exercise modal */}
      <Modal visible={showAdd} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAdd(false)}>
        <View style={[s.modal, { paddingTop: insets.top + 16 }]}>
          <View style={s.modalBar}>
            <Text style={s.modalTitle}>Add Exercise</Text>
            <TouchableOpacity onPress={() => { setShowAdd(false); setSearch(""); }}>
              <Ionicons name="close" size={24} color={colors.foreground} />
            </TouchableOpacity>
          </View>
          <View style={s.searchBox}>
            <Ionicons name="search" size={16} color={colors.mutedForeground} />
            <TextInput
              style={s.searchInput}
              placeholder="Search..."
              placeholderTextColor={colors.mutedForeground}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          <FlatList
            data={filteredExercises}
            keyExtractor={e => e.id}
            contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
            renderItem={({ item }) => {
              const already = addedIds.has(item.id);
              return (
                <TouchableOpacity
                  style={[s.exItem, already && s.exItemDone]}
                  onPress={() => {
                    if (!already) {
                      addExercise.mutate(
                        { id: id!, data: { exerciseId: item.id, sets: item.defaultSets, reps: item.defaultReps, restSeconds: item.defaultRestSeconds } },
                        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) }) }
                      );
                    }
                  }}
                  disabled={already}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.exItemName}>{item.name}</Text>
                    <Text style={s.exItemMeta}>{item.categoryName} · {item.difficulty}</Text>
                  </View>
                  {already
                    ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                    : <Ionicons name="add-circle-outline" size={20} color={colors.mutedForeground} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
    nameInput: { height: 52, backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, fontFamily: "Inter_700Bold", fontSize: 18, color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.5 },
    deleteBtn: { width: 52, height: 52, borderRadius: colors.radius, backgroundColor: colors.destructive, alignItems: "center", justifyContent: "center" },
    sectionLabel: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 2, marginBottom: 12 },
    empty: { alignItems: "center", paddingVertical: 32, gap: 8 },
    emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    exerciseRow: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 12 },
    exName: { fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.3 },
    exMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed", marginTop: 4 },
    addBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.mutedForeground, letterSpacing: 2 },
    footer: { borderTopWidth: 1, borderTopColor: colors.border, padding: 16, backgroundColor: colors.background },
    startBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    startText: { fontFamily: "Inter_700Bold", fontSize: 15, color: colors.primaryForeground, letterSpacing: 2 },
    btnDisabled: { opacity: 0.4 },
    modal: { flex: 1, backgroundColor: colors.background },
    modalBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
    modalTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase" },
    searchBox: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, marginBottom: 4, paddingHorizontal: 12, gap: 8, height: 44 },
    searchInput: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: colors.foreground },
    exItem: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 10 },
    exItemDone: { opacity: 0.4 },
    exItemName: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground, textTransform: "uppercase" },
    exItemMeta: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
  });
}
