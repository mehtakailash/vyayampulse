import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, ScrollView, TouchableOpacity,
  ActivityIndicator, TextInput, Platform, Alert, Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useListExercises, useListExerciseCategories, useUpdateExercise, useDeleteExercise, useFavoriteExercise, useUnfavoriteExercise, getListExercisesQueryKey } from "@workspace/api-client-react";
import type { Exercise } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";

export default function ExercisesScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [editForm, setEditForm] = useState({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner" as "beginner" | "intermediate" | "advanced", isCompound: false });
  const updateExerciseMutation = useUpdateExercise();
  const deleteExerciseMutation = useDeleteExercise();
  const favoriteMutation = useFavoriteExercise();
  const unfavoriteMutation = useUnfavoriteExercise();

  const startEdit = (ex: Exercise) => {
    setEditingExercise(ex);
    setEditForm({
      name: ex.name, category: ex.category, equipment: ex.equipment ?? "",
      defaultSets: String(ex.defaultSets), defaultReps: String(ex.defaultReps),
      defaultRestSeconds: String(ex.defaultRestSeconds),
      difficulty: (ex.difficulty as "beginner" | "intermediate" | "advanced") ?? "beginner",
      isCompound: ex.isCompound ?? false,
    });
  };

  const { data: categories } = useListExerciseCategories();
  const { data: exercises, isLoading } = useListExercises(
    category ? { category } : undefined
  );

  const q = search.toLowerCase();
  const filtered = (exercises ?? []).filter(e =>
    !search ||
    e.name.toLowerCase().includes(q) ||
    (e.categoryName ?? "").toLowerCase().includes(q)
  );

  const insets = useSafeAreaInsets();
  const s = makeStyles(colors);

  return (
    <View style={[s.safeArea, { paddingTop: insets.top }]}>
      <Text style={s.title}>Exercises</Text>

      {/* Search */}
      <View style={s.searchBox}>
        <Ionicons name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          style={s.searchInput}
          placeholder="Search exercises..."
          placeholderTextColor={colors.mutedForeground}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category pills */}
      <View style={s.pillRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.pillScrollContent}
        >
          {[null, ...(categories ?? [])].map(item => {
            const isActive = category === (item?.id ?? null);
            return (
              <TouchableOpacity
                key={item?.id ?? "__all__"}
                style={[s.pill, isActive && s.pillActive]}
                onPress={() => setCategory(item?.id ?? null)}
              >
                <Text style={[s.pillText, isActive && s.pillTextActive]}>
                  {item?.name ?? "All"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={s.listArea}>
        {isLoading && (
          <ActivityIndicator color={colors.primary} style={s.loadingIndicator} />
        )}
        <FlatList
          data={isLoading ? [] : filtered}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: Platform.OS === "web" ? 114 : 90,
          }}
          ListEmptyComponent={
            !isLoading ? (
              <View style={s.empty}>
                <MaterialCommunityIcons name="dumbbell" size={40} color={colors.muted} />
                <Text style={s.emptyText}>No exercises found</Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={s.card}
              onPress={() => router.push(`/exercise/${item.id}`)}
              activeOpacity={0.75}
            >
              <View style={{ flex: 1, marginRight: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 2 }}>
                  <Text style={s.cardName}>{item.name}</Text>
                  {item.isCustom && (
                    <View style={s.customBadge}><Text style={s.customBadgeText}>Custom</Text></View>
                  )}
                </View>
                <Text style={s.cardMeta} numberOfLines={1}>
                  {item.categoryName} · {item.equipment} · {item.difficulty}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", flexDirection: "row", gap: 4, flexShrink: 0 }}>
                {item.isCustom && (
                  <>
                    <TouchableOpacity style={s.iconBtn} onPress={(e) => { e.stopPropagation?.(); startEdit(item); }}>
                      <Ionicons name="pencil-outline" size={16} color={colors.mutedForeground} />
                    </TouchableOpacity>
                    <TouchableOpacity style={s.iconBtn} onPress={(e) => { e.stopPropagation?.(); Alert.alert("Delete Exercise", `Delete "${item.name}"? This cannot be undone.`, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: async () => {
                        await deleteExerciseMutation.mutateAsync({ id: item.id });
                        queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                      }},
                    ]); }}>
                      <Ionicons name="trash-outline" size={16} color={colors.mutedForeground} />
                    </TouchableOpacity>
                  </>
                )}
                <TouchableOpacity
                  style={[s.iconBtn, { marginRight: 2 }]}
                  onPress={async (e) => {
                    e.stopPropagation?.();
                    if (item.isFavorite) {
                      await unfavoriteMutation.mutateAsync({ id: item.id });
                    } else {
                      await favoriteMutation.mutateAsync({ id: item.id });
                    }
                    queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                  }}
                >
                  <Ionicons name={item.isFavorite ? "heart" : "heart-outline"} size={18} color={item.isFavorite ? "#ef4444" : colors.mutedForeground} />
                </TouchableOpacity>
                {item.isCompound && (
                  <View style={s.compoundBadge}>
                    <Text style={s.compoundText}>Compound</Text>
                  </View>
                )}
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </View>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Edit modal */}
      <Modal visible={!!editingExercise} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditingExercise(null)}>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 20, paddingTop: 24, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: colors.foreground, textTransform: "uppercase" }}>Edit Exercise</Text>
            <TouchableOpacity onPress={() => setEditingExercise(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={24} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 60 }}>
            <Text style={s.formLabel}>EXERCISE NAME *</Text>
            <TextInput style={[s.formInput, { marginTop: 6 }]} placeholder="e.g. Bulgarian Split Squat" placeholderTextColor={colors.mutedForeground} value={editForm.name} onChangeText={v => setEditForm(p => ({ ...p, name: v }))} autoCorrect={false} />
            <Text style={[s.formLabel, { marginTop: 8 }]}>CATEGORY *</Text>
            {["chest","back","shoulders","legs","arms","core","cardio","full body","other"].map(c => (
              <TouchableOpacity key={c} style={[s.optionRow, editForm.category === c && s.optionRowActive, { marginTop: 4 }]} onPress={() => setEditForm(p => ({ ...p, category: c }))}>
                <Text style={[s.optionText, editForm.category === c && s.optionTextActive]}>{c.charAt(0).toUpperCase() + c.slice(1)}</Text>
              </TouchableOpacity>
            ))}
            <Text style={[s.formLabel, { marginTop: 8 }]}>EQUIPMENT</Text>
            <TextInput style={[s.formInput, { marginTop: 6 }]} placeholder="e.g. Barbell, Dumbbell, Bodyweight" placeholderTextColor={colors.mutedForeground} value={editForm.equipment} onChangeText={v => setEditForm(p => ({ ...p, equipment: v }))} autoCorrect={false} />
            <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.formLabel}>SETS</Text>
                <TextInput style={[s.formInput, { marginTop: 6, textAlign: "center" }]} keyboardType="numeric" value={editForm.defaultSets} onChangeText={v => setEditForm(p => ({ ...p, defaultSets: v }))} placeholderTextColor={colors.mutedForeground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.formLabel}>REPS</Text>
                <TextInput style={[s.formInput, { marginTop: 6, textAlign: "center" }]} keyboardType="numeric" value={editForm.defaultReps} onChangeText={v => setEditForm(p => ({ ...p, defaultReps: v }))} placeholderTextColor={colors.mutedForeground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.formLabel}>REST (s)</Text>
                <TextInput style={[s.formInput, { marginTop: 6, textAlign: "center" }]} keyboardType="numeric" value={editForm.defaultRestSeconds} onChangeText={v => setEditForm(p => ({ ...p, defaultRestSeconds: v }))} placeholderTextColor={colors.mutedForeground} />
              </View>
            </View>
            <Text style={[s.formLabel, { marginTop: 8 }]}>DIFFICULTY</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              {(["beginner","intermediate","advanced"] as const).map(d => (
                <TouchableOpacity key={d} style={[s.optionRow, { flex: 1, alignItems: "center" }, editForm.difficulty === d && s.optionRowActive]} onPress={() => setEditForm(p => ({ ...p, difficulty: d }))}>
                  <Text style={[s.optionText, editForm.difficulty === d && s.optionTextActive]}>{d.charAt(0).toUpperCase() + d.slice(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={[s.optionRow, { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }]} onPress={() => setEditForm(p => ({ ...p, isCompound: !p.isCompound }))}>
              <Text style={s.optionText}>Compound Movement</Text>
              <Ionicons name={editForm.isCompound ? "toggle" : "toggle-outline"} size={28} color={editForm.isCompound ? colors.primary : colors.mutedForeground} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.saveBtn, (!editForm.name.trim() || updateExerciseMutation.isPending) && s.saveBtnDisabled, { marginTop: 16 }]}
              disabled={!editForm.name.trim() || updateExerciseMutation.isPending}
              onPress={async () => {
                if (!editingExercise) return;
                try {
                  await updateExerciseMutation.mutateAsync({ id: editingExercise.id, data: {
                    name: editForm.name.trim(), category: editForm.category, equipment: editForm.equipment || undefined,
                    defaultSets: parseInt(editForm.defaultSets) || 3, defaultReps: parseInt(editForm.defaultReps) || 10,
                    defaultRestSeconds: parseInt(editForm.defaultRestSeconds) || 60,
                    difficulty: editForm.difficulty, isCompound: editForm.isCompound,
                  }});
                  await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                  setEditingExercise(null);
                } catch {
                  Alert.alert("Error", "Failed to save changes. Please try again.");
                }
              }}
            >
              {updateExerciseMutation.isPending
                ? <ActivityIndicator color={colors.primaryForeground} size="small" />
                : <Text style={s.saveBtnText}>SAVE CHANGES</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground, paddingHorizontal: 16, marginBottom: 12, marginTop: Platform.OS === "web" ? 20 : 8 },
    searchBox: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 12, gap: 8, height: 46 },
    searchInput: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: colors.foreground },
    pillRow: { height: 58, flexShrink: 0 },
    pillScrollContent: { paddingHorizontal: 16, gap: 8, paddingTop: 6, paddingBottom: 6, flexDirection: "row", alignItems: "center" },
    pill: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    pillText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.mutedForeground },
    pillTextActive: { color: colors.primaryForeground },
    listArea: { flex: 1 },
    loadingIndicator: { marginTop: 32 },
    empty: { alignItems: "center", paddingTop: 60, gap: 12 },
    emptyText: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    card: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 8, flexDirection: "row", alignItems: "center" },
    cardName: { fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground },
    cardMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 3, textTransform: "capitalize" },
    compoundBadge: { backgroundColor: colors.secondary, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 },
    compoundText: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground },
    customBadge: { backgroundColor: colors.primary + "1A", borderWidth: 1, borderColor: colors.primary + "66", borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
    customBadgeText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, textTransform: "uppercase", letterSpacing: 0.5 },
    iconBtn: { padding: 6, borderRadius: 6 },
    formLabel: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 1.5, textTransform: "uppercase" },
    formInput: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular", fontSize: 15, paddingHorizontal: 14, paddingVertical: 12 },
    optionRow: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    optionRowActive: { borderColor: colors.primary, backgroundColor: colors.primary + "1A" },
    optionText: { fontFamily: "Inter_500Medium", fontSize: 14, color: colors.mutedForeground },
    optionTextActive: { color: colors.primary, fontFamily: "Inter_700Bold" },
    saveBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, paddingVertical: 16, alignItems: "center" },
    saveBtnDisabled: { opacity: 0.45 },
    saveBtnText: { fontFamily: "Inter_700Bold", fontSize: 13, color: colors.primaryForeground, letterSpacing: 1.5, textTransform: "uppercase" },
  });
}
