import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, TextInput, Modal, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  useListWorkouts, useCreateWorkout, getListWorkoutsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";

export default function WorkoutsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: workouts, isLoading, refetch, isRefetching } = useListWorkouts();
  const createWorkout = useCreateWorkout();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const s = makeStyles(colors);

  const handleCreate = () => {
    if (!newName.trim()) return;
    createWorkout.mutate(
      { data: { name: newName.trim() } },
      {
        onSuccess: (workout) => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          queryClient.invalidateQueries({ queryKey: getListWorkoutsQueryKey() });
          setShowCreate(false);
          setNewName("");
          router.push(`/workout/${workout.id}`);
        },
      }
    );
  };

  return (
    <View style={[s.container, { paddingTop: topPad }]}>
      <View style={s.header}>
        <Text style={s.title}>Workouts</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setShowCreate(true)}>
          <Ionicons name="add" size={22} color={colors.primaryForeground} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={workouts ?? []}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Platform.OS === "web" ? 114 : 90 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="list-outline" size={48} color={colors.muted} />
              <Text style={s.emptyText}>No workout plans yet</Text>
              <Text style={s.emptySubText}>Tap + to create your first plan</Text>
            </View>
          }
          renderItem={({ item }) => {
            const cats = [...new Set(item.exercises.map(e => e.exercise.categoryName).filter(Boolean))];
            return (
              <TouchableOpacity
                style={s.card}
                onPress={() => router.push(`/workout/${item.id}`)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.cardName}>{item.name}</Text>
                  <Text style={s.cardMeta}>{item.exercises.length} exercises</Text>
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
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Create modal */}
      <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>New Workout Plan</Text>
            <TextInput
              style={s.modalInput}
              placeholder="Plan name..."
              placeholderTextColor={colors.mutedForeground}
              value={newName}
              onChangeText={setNewName}
              autoFocus
              onSubmitEditing={handleCreate}
            />
            <View style={s.modalRow}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => { setShowCreate(false); setNewName(""); }}>
                <Text style={s.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.createBtn, (!newName.trim() || createWorkout.isPending) && s.btnDisabled]}
                onPress={handleCreate}
                disabled={!newName.trim() || createWorkout.isPending}
              >
                <Text style={s.createText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.5 },
    addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    empty: { alignItems: "center", paddingTop: 80, gap: 8 },
    emptyText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
    emptySubText: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.muted },
    card: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 12 },
    cardName: { fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.3 },
    cardMeta: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.mutedForeground, marginTop: 2 },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6 },
    badge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center" },
    modalBox: { backgroundColor: colors.card, borderRadius: colors.radius * 2, borderWidth: 1, borderColor: colors.border, padding: 24, width: "85%", gap: 16 },
    modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 1 },
    modalInput: { backgroundColor: colors.background, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 15, color: colors.foreground },
    modalRow: { flexDirection: "row", gap: 10 },
    cancelBtn: { flex: 1, height: 44, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    cancelText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.mutedForeground },
    createBtn: { flex: 1, height: 44, borderRadius: colors.radius, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    createText: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.primaryForeground },
    btnDisabled: { opacity: 0.4 },
  });
}
