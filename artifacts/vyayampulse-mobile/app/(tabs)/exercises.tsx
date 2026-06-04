import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, ScrollView, TouchableOpacity,
  ActivityIndicator, TextInput, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useListExercises, useListExerciseCategories } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

export default function ExercisesScreen() {
  const colors = useColors();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);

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
                <Text style={s.cardName}>{item.name}</Text>
                <Text style={s.cardMeta} numberOfLines={1}>
                  {item.categoryName} · {item.equipment} · {item.difficulty}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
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
  });
}
