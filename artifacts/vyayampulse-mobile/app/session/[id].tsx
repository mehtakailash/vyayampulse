import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Alert, Modal, FlatList, Platform,
} from "react-native";
import ExerciseAnimation from "@/components/ExerciseAnimation";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  useGetSession, useUpdateSession, useLogSet, useGetAiRestSuggestion,
  useAddExerciseToSession, useRemoveExerciseFromSession, useDeleteSession,
  usePauseSession, useResumeSession, useRepeatSession, usePatchSessionExercisePlannedSets,
  useListExercises, useListSessions, useListExerciseCategories, useCreateExercise,
  useUpdateExercise, useDeleteExercise,
  getGetSessionQueryKey, getListSessionsQueryKey, getListExercisesQueryKey,
  addExerciseToSession,
} from "@workspace/api-client-react";
import type { Exercise, WorkoutSession, SetLog } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useWeightUnit } from "@/hooks/useWeightUnit";

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const { unit, fromKg, toKg } = useWeightUnit();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();

  const { data: session, isLoading } = useGetSession(id!, { query: { enabled: !!id, queryKey: getGetSessionQueryKey(id!) } });
  const updateSession = useUpdateSession();
  const pauseSessionMut = usePauseSession();
  const resumeSessionMut = useResumeSession();
  const logSetMutation = useLogSet();
  const getAiRest = useGetAiRestSuggestion();
  const addExercise = useAddExerciseToSession();
  const removeExercise = useRemoveExerciseFromSession();
  const deleteSessionMutation = useDeleteSession();
  const repeatSessionMut = useRepeatSession();
  const patchSets = usePatchSessionExercisePlannedSets();
  const { data: allExercises } = useListExercises();
  const { data: allSessions } = useListSessions();
  const { data: categories } = useListExerciseCategories();
  const createExercise = useCreateExercise();
  const updateExerciseMutation = useUpdateExercise();
  const deleteExerciseMutation = useDeleteExercise();

  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [howToExercise, setHowToExercise] = useState<Exercise | null>(null);

  const startEditExercise = (ex: Exercise) => {
    setEditingExercise(ex);
    setNewEx({
      name: ex.name,
      category: ex.category,
      equipment: ex.equipment ?? "",
      defaultSets: String(ex.defaultSets),
      defaultReps: String(ex.defaultReps),
      defaultRestSeconds: String(ex.defaultRestSeconds),
      difficulty: (ex.difficulty as "beginner" | "intermediate" | "advanced") ?? "beginner",
      isCompound: ex.isCompound ?? false,
    });
    setAddTab("create");
  };

  const cancelEdit = () => {
    setEditingExercise(null);
    setNewEx({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner", isCompound: false });
  };

  const [restRemaining, setRestRemaining] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [openExerciseId, setOpenExerciseId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addTab, setAddTab] = useState<"library" | "history" | "create">("library");
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [expandedPast, setExpandedPast] = useState<string | null>(null);
  const [setInputs, setSetInputs] = useState<Record<string, { weight: string; reps: string }>>({});
  const storageKey = id ? `session_inputs_${id}` : null;

  const [newEx, setNewEx] = useState({
    name: "", category: "chest", equipment: "",
    defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60",
    difficulty: "beginner" as "beginner" | "intermediate" | "advanced",
    isCompound: false,
  });

  // Load unsaved inputs from AsyncStorage on mount
  useEffect(() => {
    if (!storageKey) return;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!raw) return;
      try { setSetInputs(JSON.parse(raw)); } catch {}
    });
  }, [storageKey]);

  // Persist unsaved inputs to AsyncStorage whenever they change
  useEffect(() => {
    if (!storageKey || Object.keys(setInputs).length === 0) return;
    AsyncStorage.setItem(storageKey, JSON.stringify(setInputs));
  }, [storageKey, setInputs]);

  useEffect(() => {
    if (!session) return;
    const toUtc = (s: string) => new Date(s.endsWith("Z") || s.includes("+") ? s : s + "Z").getTime();
    const start = toUtc(session.startedAt);
    const paused = session.pausedDurationSeconds * 1000;
    if (session.completedAt) {
      setElapsed(Math.max(0, Math.floor((toUtc(session.completedAt) - start - paused) / 1000)));
      return;
    }
    if (session.pausedAt) {
      const frozenAt = toUtc(session.pausedAt);
      setElapsed(Math.max(0, Math.floor((frozenAt - start - paused) / 1000)));
      return;
    }
    const calc = () => setElapsed(Math.max(0, Math.floor((Date.now() - start - paused) / 1000)));
    calc();
    const tick = setInterval(calc, 1000);
    return () => clearInterval(tick);
  }, [session?.startedAt, session?.completedAt, session?.pausedAt, session?.pausedDurationSeconds]);

  useEffect(() => {
    if (restRemaining <= 0) return;
    const t = setInterval(() => setRestRemaining(r => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [restRemaining]);

  const isActive = session && !session.completedAt;
  const pastSessions = (allSessions ?? []).filter(s => s.completedAt && s.id !== id);
  const eq = exerciseSearch.toLowerCase();
  const filteredExercises = (allExercises ?? []).filter(e =>
    !exerciseSearch ||
    e.name.toLowerCase().includes(eq) ||
    (e.categoryName ?? "").toLowerCase().includes(eq)
  );

  const getInput = (exerciseId: string, setNumber: number) => {
    const key = `${exerciseId}-${setNumber}`;
    return setInputs[key] ?? { weight: "0", reps: "0" };
  };
  const setInput = (exerciseId: string, setNumber: number, field: "weight" | "reps", value: string) => {
    const key = `${exerciseId}-${setNumber}`;
    setSetInputs(prev => ({ ...prev, [key]: { ...getInput(exerciseId, setNumber), [field]: value } }));
  };

  const handleFinish = () => {
    Alert.alert("Finish Workout?", "This will mark the session as complete.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Finish", style: "default", onPress: () => {
          updateSession.mutate({ id: id!, data: { completedAt: new Date().toISOString() } }, {
            onSuccess: () => {
              if (storageKey) AsyncStorage.removeItem(storageKey);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
              queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
              router.back();
            }
          });
        }
      }
    ]);
  };

  const handleLogSet = (exerciseId: string, setNumber: number, defaultRest: number, exerciseName: string, category: string, isCompound: boolean) => {
    const inp = getInput(exerciseId, setNumber);
    const reps = parseInt(inp.reps) || 0;
    const rawWeight = parseFloat(inp.weight) || 0;
    const isRunExercise = category.toLowerCase() === "running";
    const weightKg = isRunExercise ? rawWeight : toKg(rawWeight);
    if (reps <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Snapshot for rollback
    const snapshot = queryClient.getQueryData<WorkoutSession>(getGetSessionQueryKey(id!));
    // Clear any remaining rest from the previous set immediately
    setRestRemaining(0);
    // Write directly into the cache — instant UI update
    queryClient.setQueryData<WorkoutSession>(getGetSessionQueryKey(id!), (old) => {
      if (!old) return old;
      return {
        ...old,
        exercises: old.exercises.map(ex => {
          if (ex.exerciseId !== exerciseId) return ex;
          const newSet: SetLog = { setNumber, reps, weightKg: weightKg || null, restSeconds: defaultRest, completedAt: new Date().toISOString() };
          const existsIdx = ex.sets.findIndex(s => s.setNumber === setNumber);
          const newSets = existsIdx >= 0
            ? ex.sets.map(s => s.setNumber === setNumber ? newSet : s)
            : [...ex.sets, newSet].sort((a, b) => a.setNumber - b.setNumber);
          return { ...ex, sets: newSets };
        }),
      };
    });
    logSetMutation.mutate(
      { id: id!, exerciseId, data: { setNumber, reps, weightKg: weightKg || undefined, restSeconds: defaultRest } },
      {
        onSuccess: (serverSession) => {
          // Replace cache with server-confirmed data (no extra GET needed)
          queryClient.setQueryData(getGetSessionQueryKey(id!), serverSession);
          setRestRemaining(defaultRest);
          getAiRest.mutate({ data: { exerciseName, exerciseCategory: category, setsCompleted: setNumber, totalSets: 5, lastSetReps: reps, isCompound } }, {
            onSuccess: res => {
              // Show AI suggestion as info text only — never override the timer
              // (overriding caused the timer to unexpectedly jump to 3 min for compound exercises)
              if (res.reason || res.suggestedRestSeconds) {
                const mins = Math.floor((res.suggestedRestSeconds ?? 0) / 60);
                const secs = (res.suggestedRestSeconds ?? 0) % 60;
                const timeStr = res.suggestedRestSeconds
                  ? (mins > 0 ? `${mins}m${secs > 0 ? ` ${secs}s` : ""}` : `${secs}s`)
                  : null;
                setAiSuggestion(timeStr ? `${timeStr} suggested — ${res.reason ?? ""}`.trim() : (res.reason ?? null));
              }
            }
          });
        },
        onError: () => {
          // Rollback to snapshot
          queryClient.setQueryData(getGetSessionQueryKey(id!), snapshot);
        }
      }
    );
  };

  const handleAddFromLibrary = (exId: string, sets: number, reps: number, rest: number) => {
    addExercise.mutate(
      { id: id!, data: { exerciseId: exId, plannedSets: sets, plannedReps: reps, restSeconds: rest } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) }
    );
  };

  const handleChangePlannedSets = (exerciseId: string, current: number, delta: number, logged: number) => {
    const next = Math.max(Math.max(1, logged), current + delta);
    if (next === current) return;
    patchSets.mutate(
      { id: id!, exerciseId, data: { plannedSets: next } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) }
    );
  };

  const handleCopyAll = async (exercises: any[]) => {
    const addedIds = new Set((session?.exercises ?? []).map(e => e.exercise.id));
    for (const pe of exercises) {
      if (!addedIds.has(pe.exercise.id)) {
        await addExerciseToSession(id!, {
          exerciseId: pe.exercise.id,
          plannedSets: pe.plannedSets || pe.exercise.defaultSets,
          plannedReps: pe.plannedReps || pe.exercise.defaultReps,
          restSeconds: pe.restSeconds || pe.exercise.defaultRestSeconds,
        }).catch(() => {});
      }
    }
    queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
    setAddModalOpen(false);
  };

  const s = makeStyles(colors);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  if (isLoading || !session) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  const sessionName = (!session.name || session.name === "Empty Session")
    ? format(new Date(session.startedAt), "EEE, MMM d")
    : session.name;
  const addedIds = new Set(session.exercises.map(e => e.exercise.id));
  const sessionExIdByCanonical = new Map(session.exercises.map(e => [e.exercise.id, e.exerciseId]));

  return (
    <View style={[s.container, { paddingBottom: bottomPad }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {/* Session info */}
        <View style={s.sessionHeader}>
          <Text style={s.sessionName}>{sessionName}</Text>
          <View style={s.badgeRow}>
            {[...new Set((session.exercises).map(e => e.exercise.categoryName).filter(Boolean))].map(cat => (
              <View key={cat} style={s.badge}><Text style={s.badgeText}>{cat}</Text></View>
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
            <Ionicons name="timer-outline" size={14} color={isActive ? colors.primary : colors.mutedForeground} />
            <Text style={[s.elapsedText, !isActive && { color: colors.mutedForeground }]}>
              {(() => {
                const h = Math.floor(elapsed / 3600);
                const m = Math.floor((elapsed % 3600) / 60);
                const sec = elapsed % 60;
                return h > 0
                  ? `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`
                  : `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
              })()}
            </Text>
            {session.completedAt && <Text style={s.completedLabel}>COMPLETED</Text>}
          </View>
          {!isActive && (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <TouchableOpacity
                style={[s.repeatBtn, repeatSessionMut.isPending && { opacity: 0.5 }]}
                disabled={repeatSessionMut.isPending}
                onPress={() => {
                  repeatSessionMut.mutate({ id: id! }, {
                    onSuccess: (newSession) => {
                      queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
                      router.replace(`/session/${newSession.id}` as any);
                    }
                  });
                }}
              >
                <Ionicons name="refresh-outline" size={15} color={colors.primary} />
                <Text style={s.repeatBtnText}>Repeat</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.deleteBtnRow}
                onPress={() => {
                  Alert.alert("Delete Session?", "This cannot be undone.", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: () => {
                      deleteSessionMutation.mutate({ id: id! }, {
                        onSuccess: () => {
                          queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
                          router.back();
                        }
                      });
                    }}
                  ]);
                }}
              >
                <Ionicons name="trash-outline" size={15} color={colors.destructive ?? "#ef4444"} />
                <Text style={s.deleteBtnRowText}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Rest timer */}
        {restRemaining > 0 && (
          <View style={s.timerCard}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={s.timerLabel}>REST TIMER</Text>
              <TouchableOpacity onPress={() => setRestRemaining(0)}>
                <Text style={s.skipText}>SKIP</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.timerNum}>
              {Math.floor(restRemaining / 60)}:{(restRemaining % 60).toString().padStart(2, "0")}
            </Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <TouchableOpacity style={s.timerBtn} onPress={() => setRestRemaining(r => Math.max(0, r - 15))}>
                <Ionicons name="remove" size={20} color={colors.primaryForeground} />
              </TouchableOpacity>
              <TouchableOpacity style={s.timerBtn} onPress={() => setRestRemaining(r => r + 15)}>
                <Ionicons name="add" size={20} color={colors.primaryForeground} />
              </TouchableOpacity>
            </View>
            {aiSuggestion && (
              <Text style={s.aiText}>✦ {aiSuggestion}</Text>
            )}
          </View>
        )}

        {/* Exercises */}
        {session.exercises.map(se => {
          const isOpen = openExerciseId === se.exerciseId;
          const loggedCount = se.sets.length;
          const isRunning = se.exercise.categoryName === "Running";
          return (
            <View key={se.exerciseId} style={s.exerciseCard}>
              <TouchableOpacity
                style={s.exerciseHeader}
                onPress={() => setOpenExerciseId(isOpen ? null : se.exerciseId)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.exerciseName}>{se.exercise.name}</Text>
                  <Text style={s.exerciseMeta}>
                    {se.exercise.categoryName} ·{" "}
                    {loggedCount > 0 ? `${loggedCount}/${se.plannedSets} sets` : `${se.plannedSets} sets planned`}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  {isActive && (
                    <>
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                        disabled={se.plannedSets <= Math.max(1, loggedCount)}
                        onPress={() => handleChangePlannedSets(se.exerciseId, se.plannedSets, -1, loggedCount)}
                      >
                        <Ionicons name="remove-circle-outline" size={20} color={se.plannedSets <= Math.max(1, loggedCount) ? colors.muted : colors.primary} />
                      </TouchableOpacity>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: colors.mutedForeground, minWidth: 22, textAlign: "center" }}>
                        {se.plannedSets}
                      </Text>
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                        onPress={() => handleChangePlannedSets(se.exerciseId, se.plannedSets, 1, loggedCount)}
                      >
                        <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
                      </TouchableOpacity>
                    </>
                  )}
                  <TouchableOpacity
                    onPress={() => setHowToExercise(se.exercise as Exercise)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                  </TouchableOpacity>
                  {isActive && (
                    <TouchableOpacity
                      onPress={() => {
                        removeExercise.mutate({ id: id!, exerciseId: se.exerciseId }, {
                          onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) })
                        });
                      }}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.muted} />
                    </TouchableOpacity>
                  )}
                  <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
                </View>
              </TouchableOpacity>

              {isOpen && isActive && (
                <View style={s.setsContainer}>
                  {/* Column headers */}
                  <View style={s.setRow}>
                    <Text style={[s.colHeader, { width: 24 }]}>#</Text>
                    <Text style={[s.colHeader, { flex: 1 }]}>{isRunning ? "KM" : unit.toUpperCase()}</Text>
                    <Text style={[s.colHeader, { flex: 1 }]}>{isRunning ? "MIN" : "REPS"}</Text>
                    <View style={{ width: 44 }} />
                  </View>
                  {Array.from({ length: se.plannedSets }).map((_, i) => {
                    const setNumber = i + 1;
                    const existing = se.sets.find(s => s.setNumber === setNumber);
                    const isLogged = !!existing;
                    const inp = getInput(se.exerciseId, setNumber);
                    return (
                      <View key={setNumber} style={[s.setRow, isLogged && s.setRowLogged]}>
                        <Text style={[s.setNum, { width: 24 }]}>{setNumber}</Text>
                        <TextInput
                          style={[s.setInput, { flex: 1 }]}
                          keyboardType="decimal-pad"
                          value={isLogged ? String(isRunning ? (existing?.weightKg ?? 0) : fromKg(existing?.weightKg ?? 0)) : inp.weight}
                          onChangeText={v => setInput(se.exerciseId, setNumber, "weight", v)}
                          editable={!isLogged}
                          placeholderTextColor={colors.mutedForeground}
                        />
                        <TextInput
                          style={[s.setInput, { flex: 1 }]}
                          keyboardType="number-pad"
                          value={isLogged ? String(existing?.reps ?? 0) : inp.reps}
                          onChangeText={v => setInput(se.exerciseId, setNumber, "reps", v)}
                          editable={!isLogged}
                          placeholderTextColor={colors.mutedForeground}
                        />
                        <TouchableOpacity
                          style={[s.logBtn, isLogged && s.logBtnDone, { width: 44 }]}
                          onPress={() => !isLogged && handleLogSet(
                            se.exerciseId, setNumber,
                            se.restSeconds || se.exercise.defaultRestSeconds || 60,
                            se.exercise.name, se.exercise.categoryName ?? "", se.exercise.isCompound
                          )}
                          disabled={isLogged}
                        >
                          <Ionicons name="checkmark" size={18} color={isLogged ? colors.primary : colors.mutedForeground} />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}

              {isOpen && !isActive && (
                <View style={s.setsContainer}>
                  {se.sets.length === 0
                    ? <Text style={s.noSetsText}>No sets logged</Text>
                    : se.sets.map(sl => (
                      <View key={sl.setNumber} style={[s.setRow, s.setRowLogged]}>
                        <Text style={[s.setNum, { width: 24 }]}>{sl.setNumber}</Text>
                        <Text style={[s.setVal, { flex: 1 }]}>{isRunning ? (sl.weightKg ?? 0) : fromKg(sl.weightKg ?? 0)} {isRunning ? "km" : unit}</Text>
                        <Text style={[s.setVal, { flex: 1 }]}>{sl.reps} {isRunning ? "min" : "reps"}</Text>
                        <View style={{ width: 44 }} />
                      </View>
                    ))
                  }
                </View>
              )}
            </View>
          );
        })}

        {/* Add exercise button (active only) */}
        {isActive && (
          <TouchableOpacity style={s.addExBtn} onPress={() => setAddModalOpen(true)}>
            <Ionicons name="add" size={22} color={colors.mutedForeground} />
            <Text style={s.addExText}>ADD EXERCISE</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Footer action buttons */}
      {isActive && (
        <View style={[s.footer, { paddingBottom: Math.max(bottomPad, 16) }]}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {!session.pausedAt ? (
              <TouchableOpacity
                style={[s.pauseBtn]}
                onPress={() => pauseSessionMut.mutate({ id: id! }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) })}
              >
                <Ionicons name="pause" size={16} color={colors.primary} />
                <Text style={s.pauseText}>PAUSE</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[s.pauseBtn, { borderColor: colors.primary }]}
                onPress={() => resumeSessionMut.mutate({ id: id! }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) })}
              >
                <Ionicons name="play" size={16} color={colors.primary} />
                <Text style={s.pauseText}>RESUME</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[s.finishBtn, { flex: 1 }]} onPress={handleFinish}>
              <Text style={s.finishText}>FINISH</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Add Exercise Modal */}
      <Modal
        visible={addModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => { setAddModalOpen(false); setExerciseSearch(""); }}
      >
        <View style={[s.modal, { paddingTop: insets.top + 16 }]}>
          <View style={s.modalBar}>
            <Text style={s.modalTitle}>Add Exercise</Text>
            <TouchableOpacity onPress={() => { setAddModalOpen(false); setExerciseSearch(""); }}>
              <Ionicons name="close" size={24} color={colors.foreground} />
            </TouchableOpacity>
          </View>
          {/* Tabs */}
          <View style={s.tabRow}>
            <TouchableOpacity style={[s.tab, addTab === "library" && s.tabActive]} onPress={() => setAddTab("library")}>
              <Text style={[s.tabText, addTab === "library" && s.tabTextActive]}>LIBRARY</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.tab, addTab === "history" && s.tabActive]} onPress={() => setAddTab("history")}>
              <Text style={[s.tabText, addTab === "history" && s.tabTextActive]}>PAST</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.tab, addTab === "create" && s.tabActive]} onPress={() => setAddTab("create")}>
              <Text style={[s.tabText, addTab === "create" && s.tabTextActive]}>+ CREATE</Text>
            </TouchableOpacity>
          </View>

          {addTab === "library" && (
            <>
              <View style={s.searchBox}>
                <Ionicons name="search" size={15} color={colors.mutedForeground} />
                <TextInput
                  style={s.searchInput}
                  placeholder="Search by name or category…"
                  placeholderTextColor={colors.mutedForeground}
                  value={exerciseSearch}
                  onChangeText={setExerciseSearch}
                  autoCorrect={false}
                />
                {exerciseSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setExerciseSearch("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close-circle" size={15} color={colors.mutedForeground} />
                  </TouchableOpacity>
                )}
              </View>
              <FlatList
                data={filteredExercises}
                keyExtractor={e => e.id}
              contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
              renderItem={({ item }) => {
                const alreadyAdded = addedIds.has(item.id);
                return (
                  <View style={[s.exItem, alreadyAdded && s.exItemDone]}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => !alreadyAdded && handleAddFromLibrary(item.id, item.defaultSets, item.defaultReps, item.defaultRestSeconds)} disabled={alreadyAdded}>
                      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                        <Text style={s.exItemName}>{item.name}</Text>
                        {item.isCustom && (
                          <View style={s.customBadge}><Text style={s.customBadgeText}>Custom</Text></View>
                        )}
                      </View>
                      <Text style={s.exItemMeta}>{item.categoryName}</Text>
                    </TouchableOpacity>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      {item.isCustom && (
                        <>
                          <TouchableOpacity style={s.iconBtn} onPress={() => startEditExercise(item)}>
                            <Ionicons name="pencil-outline" size={16} color={colors.mutedForeground} />
                          </TouchableOpacity>
                          <TouchableOpacity style={s.iconBtn} onPress={() => Alert.alert("Delete Exercise", `Delete "${item.name}"? This cannot be undone.`, [
                            { text: "Cancel", style: "cancel" },
                            { text: "Delete", style: "destructive", onPress: async () => {
                              await deleteExerciseMutation.mutateAsync({ id: item.id });
                              queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                            }},
                          ])}>
                            <Ionicons name="trash-outline" size={16} color={colors.mutedForeground} />
                          </TouchableOpacity>
                        </>
                      )}
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => {
                          if (alreadyAdded) {
                            const seId = sessionExIdByCanonical.get(item.id);
                            if (seId) removeExercise.mutate({ id: id!, exerciseId: seId }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) });
                          } else {
                            handleAddFromLibrary(item.id, item.defaultSets, item.defaultReps, item.defaultRestSeconds);
                          }
                        }}
                      >
                        {alreadyAdded
                          ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                          : <Ionicons name="add-circle-outline" size={20} color={colors.mutedForeground} />}
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }}
            />
            </>
          )}

          {addTab === "create" && (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
              {/* Edit mode banner */}
              {editingExercise && (
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: colors.primary + "1A", borderWidth: 1, borderColor: colors.primary + "4D", borderRadius: colors.radius, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 16 }}>
                  <Text style={{ fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary, textTransform: "uppercase", letterSpacing: 1, flex: 1 }} numberOfLines={1}>Editing: {editingExercise.name}</Text>
                  <TouchableOpacity onPress={cancelEdit}><Text style={{ fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1 }}>Cancel</Text></TouchableOpacity>
                </View>
              )}
              {/* Name */}
              <Text style={s.formLabel}>EXERCISE NAME *</Text>
              <TextInput
                style={[s.formInput, { marginTop: 6, marginBottom: 16 }]}
                placeholder="e.g. Bulgarian Split Squat"
                placeholderTextColor={colors.mutedForeground}
                value={newEx.name}
                onChangeText={v => setNewEx(p => ({ ...p, name: v }))}
                autoCorrect={false}
              />

              {/* Category */}
              <Text style={s.formLabel}>CATEGORY *</Text>
              <View style={[s.pillWrap, { marginTop: 8, marginBottom: 16 }]}>
                {(categories ?? []).map((c: any) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[s.catPill, newEx.category === c.id && s.catPillActive]}
                    onPress={() => setNewEx(p => ({ ...p, category: c.id }))}
                  >
                    <Text style={[s.catPillText, newEx.category === c.id && s.catPillTextActive]}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Equipment */}
              <Text style={s.formLabel}>EQUIPMENT</Text>
              <TextInput
                style={[s.formInput, { marginTop: 6, marginBottom: 16 }]}
                placeholder="e.g. Barbell, Dumbbell, Bodyweight"
                placeholderTextColor={colors.mutedForeground}
                value={newEx.equipment}
                onChangeText={v => setNewEx(p => ({ ...p, equipment: v }))}
                autoCorrect={false}
              />

              {/* Sets / Reps / Rest */}
              <View style={{ flexDirection: "row", marginBottom: 16 }}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={s.formLabel}>SETS</Text>
                  <TextInput style={[s.formInput, { marginTop: 6 }]} keyboardType="numeric" value={newEx.defaultSets} onChangeText={v => setNewEx(p => ({ ...p, defaultSets: v }))} />
                </View>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={s.formLabel}>REPS</Text>
                  <TextInput style={[s.formInput, { marginTop: 6 }]} keyboardType="numeric" value={newEx.defaultReps} onChangeText={v => setNewEx(p => ({ ...p, defaultReps: v }))} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.formLabel}>REST (s)</Text>
                  <TextInput style={[s.formInput, { marginTop: 6 }]} keyboardType="numeric" value={newEx.defaultRestSeconds} onChangeText={v => setNewEx(p => ({ ...p, defaultRestSeconds: v }))} />
                </View>
              </View>

              {/* Difficulty */}
              <Text style={s.formLabel}>DIFFICULTY</Text>
              <View style={[s.pillWrap, { marginTop: 8, marginBottom: 16 }]}>
                {(["beginner", "intermediate", "advanced"] as const).map(d => (
                  <TouchableOpacity
                    key={d}
                    style={[s.catPill, newEx.difficulty === d && s.catPillActive]}
                    onPress={() => setNewEx(p => ({ ...p, difficulty: d }))}
                  >
                    <Text style={[s.catPillText, newEx.difficulty === d && s.catPillTextActive]}>
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Is Compound */}
              <TouchableOpacity style={[s.toggleRow, { marginBottom: 20 }]} onPress={() => setNewEx(p => ({ ...p, isCompound: !p.isCompound }))}>
                <View style={{ flex: 1 }}>
                  <Text style={s.formLabel}>COMPOUND MOVEMENT</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 2 }}>Works multiple muscle groups</Text>
                </View>
                <View style={[s.toggle, newEx.isCompound && s.toggleOn]}>
                  <View style={[s.toggleThumb, newEx.isCompound && s.toggleThumbOn]} />
                </View>
              </TouchableOpacity>

              {/* Save */}
              <TouchableOpacity
                style={[s.saveBtn, (!newEx.name.trim() || createExercise.isPending || updateExerciseMutation.isPending) && s.saveBtnDisabled]}
                disabled={!newEx.name.trim() || createExercise.isPending || updateExerciseMutation.isPending}
                onPress={async () => {
                  const payload = {
                    name: newEx.name.trim(),
                    category: newEx.category,
                    equipment: newEx.equipment || undefined,
                    defaultSets: parseInt(newEx.defaultSets) || 3,
                    defaultReps: parseInt(newEx.defaultReps) || 10,
                    defaultRestSeconds: parseInt(newEx.defaultRestSeconds) || 60,
                    difficulty: newEx.difficulty,
                    isCompound: newEx.isCompound,
                  };
                  try {
                    if (editingExercise) {
                      await updateExerciseMutation.mutateAsync({ id: editingExercise.id, data: payload });
                      await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                      cancelEdit();
                      setAddTab("library");
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    } else {
                      const created = await createExercise.mutateAsync({ data: payload });
                      await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                      await handleAddFromLibrary(created.id, created.defaultSets, created.defaultReps, created.defaultRestSeconds);
                      setNewEx({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner", isCompound: false });
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    }
                  } catch {
                    Alert.alert("Error", editingExercise ? "Failed to save changes." : "Failed to create exercise. Please try again.");
                  }
                }}
              >
                {(createExercise.isPending || updateExerciseMutation.isPending)
                  ? <ActivityIndicator color={colors.primaryForeground} size="small" />
                  : <Text style={s.saveBtnText}>{editingExercise ? "SAVE CHANGES" : "CREATE & ADD TO SESSION"}</Text>}
              </TouchableOpacity>
            </ScrollView>
          )}

          {addTab === "history" && (
            <FlatList
              data={pastSessions}
              keyExtractor={ps => ps.id}
              contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
              ListEmptyComponent={
                <View style={s.emptyCenter}>
                  <Ionicons name="time-outline" size={40} color={colors.muted} />
                  <Text style={s.emptyText}>No completed sessions yet</Text>
                </View>
              }
              renderItem={({ item: ps }) => {
                const isExpanded = expandedPast === ps.id;
                const psName = (!ps.name || ps.name === "Empty Session")
                  ? format(new Date(ps.startedAt), "EEE, MMM d")
                  : ps.name;
                const psExercises = ps.exercises ?? [];
                const hasNew = psExercises.some((pe: any) => !addedIds.has(pe.exercise.id));
                return (
                  <View style={s.pastCard}>
                    <TouchableOpacity style={s.pastHeader} onPress={() => setExpandedPast(isExpanded ? null : ps.id)}>
                      <Text style={s.pastName}>{psName}</Text>
                      <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
                    </TouchableOpacity>
                    {isExpanded && (
                      <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
                        {hasNew && (
                          <TouchableOpacity style={s.copyAllBtn} onPress={() => handleCopyAll(psExercises)}>
                            <Ionicons name="copy-outline" size={16} color={colors.primaryForeground} />
                            <Text style={s.copyAllText}>Copy All</Text>
                          </TouchableOpacity>
                        )}
                        {psExercises.map((pe: any) => {
                          const already = addedIds.has(pe.exercise.id);
                          return (
                            <TouchableOpacity
                              key={pe.exercise.id}
                              style={[s.pastExRow, already && s.exItemDone]}
                              onPress={() => !already && handleAddFromLibrary(
                                pe.exercise.id, pe.plannedSets || pe.exercise.defaultSets,
                                pe.plannedReps || pe.exercise.defaultReps, pe.restSeconds || pe.exercise.defaultRestSeconds
                              )}
                              disabled={already}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={s.exItemName}>{pe.exercise.name}</Text>
                                <Text style={s.exItemMeta}>{pe.plannedSets} sets · {pe.plannedReps} reps</Text>
                              </View>
                              {already
                                ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                                : <Ionicons name="add-circle-outline" size={18} color={colors.mutedForeground} />}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              }}
            />
          )}
        </View>
      </Modal>

      {/* How-to modal */}
      <Modal visible={!!howToExercise} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setHowToExercise(null)}>
        {howToExercise && (
          <View style={[s.howToModal, { paddingTop: insets.top + 16 }]}>
            <View style={s.howToBar}>
              <Text style={s.howToTitle}>{howToExercise.name}</Text>
              <TouchableOpacity onPress={() => setHowToExercise(null)}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <ExerciseAnimation exerciseId={howToExercise.id} category={howToExercise.category} width={380} height={210} />
              <View style={s.howToBody}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                  <View style={[s.howToBadge, { backgroundColor: `${colors.primary}20` }]}>
                    <Text style={[s.howToBadgeText, { color: colors.primary }]}>{howToExercise.categoryName}</Text>
                  </View>
                  {howToExercise.equipment ? (
                    <View style={s.howToBadge}>
                      <Text style={s.howToBadgeText}>{howToExercise.equipment}</Text>
                    </View>
                  ) : null}
                  {howToExercise.difficulty ? (
                    <View style={s.howToBadge}>
                      <Text style={[s.howToBadgeText, { textTransform: "capitalize" }]}>{howToExercise.difficulty}</Text>
                    </View>
                  ) : null}
                </View>
                {howToExercise.description ? (
                  <Text style={s.howToDesc}>{howToExercise.description}</Text>
                ) : null}
                {howToExercise.muscleGroups && howToExercise.muscleGroups.length > 0 ? (
                  <View style={{ marginTop: 16 }}>
                    <Text style={s.howToSectionLabel}>MUSCLES WORKED</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      {howToExercise.muscleGroups.map((mg: string) => (
                        <View key={mg} style={[s.howToBadge, { backgroundColor: `${colors.primary}18` }]}>
                          <Text style={[s.howToBadgeText, { color: colors.primary }]}>{mg}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
    sessionHeader: { marginBottom: 16 },
    sessionName: { fontSize: 24, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: -0.5 },
    elapsedText: { fontSize: 16, fontFamily: "Inter_700Bold", color: colors.primary, letterSpacing: -0.5, fontVariant: ["tabular-nums"] },
    completedLabel: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#4ade80", letterSpacing: 2 },
    repeatBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: colors.radius, borderWidth: 1, borderColor: `${colors.primary}40`, backgroundColor: `${colors.primary}10` },
    repeatBtnText: { fontFamily: "Inter_700Bold", fontSize: 13, color: colors.primary, letterSpacing: 1.5 },
    deleteBtnRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: colors.radius, borderWidth: 1, borderColor: "rgba(239,68,68,0.3)", backgroundColor: "rgba(239,68,68,0.08)" },
    deleteBtnRowText: { fontFamily: "Inter_700Bold", fontSize: 13, color: colors.destructive ?? "#ef4444", letterSpacing: 1.5 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 },
    timerCard: { backgroundColor: colors.primary, borderRadius: colors.radius, padding: 16, marginBottom: 16, gap: 8, alignItems: "center" },
    timerLabel: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.primaryForeground, letterSpacing: 2, opacity: 0.7 },
    timerNum: { fontSize: 52, fontFamily: "Inter_700Bold", color: colors.primaryForeground, letterSpacing: -2 },
    timerBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.15)", alignItems: "center", justifyContent: "center" },
    skipText: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.primaryForeground, letterSpacing: 2, opacity: 0.7 },
    aiText: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.primaryForeground, opacity: 0.85, textAlign: "center" },
    exerciseCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, marginBottom: 10, overflow: "hidden" },
    exerciseHeader: { flexDirection: "row", alignItems: "center", padding: 14, gap: 10 },
    exerciseName: { fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.3 },
    exerciseMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    setsContainer: { borderTopWidth: 1, borderTopColor: colors.border, padding: 12, gap: 6 },
    setRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4, paddingHorizontal: 4, borderRadius: 6 },
    setRowLogged: { backgroundColor: `${colors.primary}18` },
    colHeader: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 1.5, textAlign: "center" },
    setNum: { fontSize: 13, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textAlign: "center" },
    setInput: { height: 38, backgroundColor: colors.background, borderRadius: 6, borderWidth: 1, borderColor: colors.border, textAlign: "center", fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.foreground },
    setVal: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, textAlign: "center" },
    logBtn: { height: 38, alignItems: "center", justifyContent: "center", borderRadius: 6, borderWidth: 1, borderColor: colors.border },
    logBtnDone: { borderColor: `${colors.primary}40` },
    noSetsText: { textAlign: "center", fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground, paddingVertical: 8 },
    addExBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed", marginTop: 4 },
    addExText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.mutedForeground, letterSpacing: 2 },
    footer: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border },
    finishBtn: { backgroundColor: colors.destructive, borderRadius: colors.radius, height: 52, alignItems: "center", justifyContent: "center" },
    finishText: { fontFamily: "Inter_700Bold", fontSize: 15, color: "#fff", letterSpacing: 2 },
    pauseBtn: { borderWidth: 1.5, borderColor: colors.border, borderRadius: colors.radius, height: 52, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
    pauseText: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.primary, letterSpacing: 1.5 },
    modal: { flex: 1, backgroundColor: colors.background },
    modalBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 16 },
    searchBox: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, marginTop: 12, marginBottom: 4, paddingHorizontal: 12, gap: 8, height: 42 },
    searchInput: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: colors.foreground },
    modalTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase" },
    tabRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: 16 },
    tab: { paddingVertical: 12, marginRight: 24, borderBottomWidth: 2, borderBottomColor: "transparent" },
    tabActive: { borderBottomColor: colors.primary },
    tabText: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.mutedForeground, letterSpacing: 1.5 },
    tabTextActive: { color: colors.primary },
    exItem: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 10 },
    exItemDone: { opacity: 0.45 },
    exItemName: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground, textTransform: "uppercase" },
    exItemMeta: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    customBadge: { backgroundColor: colors.primary + "1A", borderWidth: 1, borderColor: colors.primary + "66", borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
    customBadgeText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, textTransform: "uppercase", letterSpacing: 0.5 },
    iconBtn: { padding: 6, borderRadius: 6 },
    emptyCenter: { alignItems: "center", paddingTop: 60, gap: 12 },
    emptyText: { fontFamily: "Inter_500Medium", fontSize: 14, color: colors.mutedForeground },
    pastCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
    pastHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12 },
    pastName: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground, textTransform: "uppercase" },
    copyAllBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, padding: 10, justifyContent: "center" },
    copyAllText: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.primaryForeground, letterSpacing: 1 },
    pastExRow: { flexDirection: "row", alignItems: "center", padding: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 10 },
    formGroup: { gap: 6 },
    formLabel: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 1.5, marginBottom: 0 },
    pillWrap: { flexDirection: "row", flexWrap: "wrap", rowGap: 8, columnGap: 8 },
    formInput: { height: 44, backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, fontFamily: "Inter_400Regular", fontSize: 14, color: colors.foreground },
    catPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    catPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    catPillText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: colors.mutedForeground },
    catPillTextActive: { color: colors.primaryForeground },
    toggleRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 12 },
    toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: colors.border, justifyContent: "center", paddingHorizontal: 2 },
    toggleOn: { backgroundColor: colors.primary },
    toggleThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.mutedForeground },
    toggleThumbOn: { backgroundColor: colors.primaryForeground, alignSelf: "flex-end" },
    saveBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 52, alignItems: "center", justifyContent: "center", marginTop: 8 },
    saveBtnDisabled: { opacity: 0.45 },
    saveBtnText: { fontFamily: "Inter_700Bold", fontSize: 13, color: colors.primaryForeground, letterSpacing: 2 },
    howToModal: { flex: 1, backgroundColor: colors.background },
    howToBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
    howToTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", flex: 1, marginRight: 8 },
    howToImage: { width: "100%", height: 220 },
    howToBody: { padding: 16 },
    howToDesc: { fontSize: 15, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 22 },
    howToSectionLabel: { fontSize: 11, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 2 },
    howToBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    howToBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
  });
}
