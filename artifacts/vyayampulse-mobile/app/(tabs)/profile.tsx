import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useGetCurrentAuthUser, useUpdateUserProfile } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useWeightUnit } from "@/hooks/useWeightUnit";
import { useAuth } from "@/hooks/useAuth";
import * as Haptics from "expo-haptics";

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const s = makeStyles(colors);
  const queryClient = useQueryClient();
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  const { token, login, logout } = useAuth(domain);
  const { data: auth, refetch: refetchAuth } = useGetCurrentAuthUser();
  const { unit, toggle } = useWeightUnit();
  const user = auth?.user ?? null;

  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const updateProfile = useUpdateUserProfile({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(["getCurrentAuthUser"], data);
        queryClient.invalidateQueries({ queryKey: ["getCurrentAuthUser"] });
        setEditing(false);
        setError(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.detail ?? err?.message ?? "Something went wrong";
        setError(msg);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      },
    },
  });

  function startEdit() {
    setUsername(user?.username ?? "");
    setDisplayName(user?.displayName ?? "");
    setError(null);
    setEditing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function cancelEdit() {
    setEditing(false);
    setError(null);
  }

  function save() {
    const u = username.trim();
    const d = displayName.trim();
    if (!u) return;
    updateProfile.mutate({
      data: {
        username: u !== user?.username ? u : null,
        displayName: d !== user?.displayName ? d : null,
      },
    });
  }

  return (
    <ScrollView
      style={[s.container, { paddingTop: insets.top }]}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={s.pageTitle}>Profile</Text>

      {!user ? (
        <View style={s.guestCard}>
          <Ionicons name="person-circle-outline" size={52} color={colors.mutedForeground} />
          <Text style={s.guestTitle}>Guest Mode</Text>
          <Text style={s.guestSub}>Sign in to save workouts across devices.</Text>
          <TouchableOpacity
            style={s.loginButton}
            onPress={async () => {
              if (Platform.OS === "web") {
                const base = domain ? `https://${domain}` : "";
                window.location.href = `${base}/api/login`;
              } else {
                await login();
                await refetchAuth();
                queryClient.invalidateQueries();
              }
            }}
            activeOpacity={0.8}
          >
            <Text style={s.loginButtonText}>Login</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={s.profileCard}>
          {/* Avatar row */}
          <View style={s.avatarRow}>
            <View style={s.avatar}>
              <Text style={s.avatarLetter}>{(user.username[0] ?? "?").toUpperCase()}</Text>
            </View>
            <View style={s.nameBlock}>
              <Text style={s.displayName} numberOfLines={1}>{user.displayName}</Text>
              <Text style={s.usernameText}>@{user.username}</Text>
              {user.isAdmin && (
                <View style={s.adminPill}>
                  <Ionicons name="shield-checkmark" size={10} color="#09090f" />
                  <Text style={s.adminPillText}>ADMIN</Text>
                </View>
              )}
            </View>
            {!editing && (
              <TouchableOpacity style={s.editIcon} onPress={startEdit} activeOpacity={0.7}>
                <Ionicons name="pencil" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            )}
          </View>

          {/* Edit form */}
          {editing && (
            <View style={s.editForm}>
              <View style={s.fieldBlock}>
                <Text style={s.fieldLabel}>Display Name</Text>
                <TextInput
                  style={s.input}
                  value={displayName}
                  onChangeText={setDisplayName}
                  maxLength={50}
                  placeholder="Your display name"
                  placeholderTextColor={colors.mutedForeground}
                  autoCorrect={false}
                />
              </View>
              <View style={s.fieldBlock}>
                <Text style={s.fieldLabel}>Username</Text>
                <View style={s.inputRow}>
                  <Text style={s.atSign}>@</Text>
                  <TextInput
                    style={[s.input, s.inputFlex]}
                    value={username}
                    onChangeText={(t) => setUsername(t.replace(/\s/g, ""))}
                    maxLength={30}
                    placeholder="username"
                    placeholderTextColor={colors.mutedForeground}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                <Text style={s.fieldHint}>3–30 chars · letters, numbers, _ or -</Text>
              </View>

              {error ? (
                <View style={s.errorBox}>
                  <Text style={s.errorText}>{error}</Text>
                </View>
              ) : null}

              <View style={s.editButtons}>
                <TouchableOpacity
                  style={[s.saveButton, (!username.trim() || updateProfile.isPending) && s.buttonDisabled]}
                  onPress={save}
                  disabled={!username.trim() || updateProfile.isPending}
                  activeOpacity={0.8}
                >
                  {updateProfile.isPending ? (
                    <ActivityIndicator size="small" color="#09090f" />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={14} color="#09090f" />
                      <Text style={s.saveButtonText}>Save</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.cancelButton}
                  onPress={cancelEdit}
                  disabled={updateProfile.isPending}
                  activeOpacity={0.7}
                >
                  <Text style={s.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Sign out */}
          {!editing && (
            <TouchableOpacity
              style={s.signOutButton}
              onPress={async () => {
                await logout();
                queryClient.invalidateQueries();
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={16} color={colors.mutedForeground} />
              <Text style={s.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Preferences */}
      <View style={s.prefCard}>
        <Text style={s.prefTitle}>Preferences</Text>
        <View style={s.prefRow}>
          <View>
            <Text style={s.prefLabel}>Weight Unit</Text>
            <Text style={s.prefSub}>Used in session logs and exercise defaults</Text>
          </View>
          <TouchableOpacity style={s.unitToggle} onPress={toggle} activeOpacity={0.7}>
            <Text style={[s.unitText, unit === "kg" && s.unitActive]}>KG</Text>
            <Text style={s.unitSep}>|</Text>
            <Text style={[s.unitText, unit === "lbs" && s.unitActive]}>LBS</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingBottom: Platform.OS === "web" ? 120 : 100, paddingTop: 8 },
    pageTitle: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground, letterSpacing: -0.5, marginBottom: 20, textTransform: "uppercase" },

    guestCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 32, alignItems: "center", gap: 12 },
    guestTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase" },
    guestSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" },
    loginButton: { backgroundColor: colors.primary, borderRadius: colors.radius, paddingVertical: 12, paddingHorizontal: 32, marginTop: 4 },
    loginButtonText: { fontSize: 13, fontFamily: "Inter_700Bold", color: colors.primaryForeground, textTransform: "uppercase", letterSpacing: 1 },

    profileCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 20, marginBottom: 16 },
    avatarRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 4 },
    avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    avatarLetter: { fontSize: 24, fontFamily: "Inter_700Bold", color: colors.foreground },
    nameBlock: { flex: 1, gap: 2 },
    displayName: { fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.3 },
    usernameText: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    adminPill: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.primary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start", marginTop: 2 },
    adminPillText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#09090f", letterSpacing: 1.5, textTransform: "uppercase" },
    editIcon: { padding: 8, borderRadius: 8, backgroundColor: colors.muted },

    editForm: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 16, paddingTop: 16, gap: 14 },
    fieldBlock: { gap: 6 },
    fieldLabel: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1.5 },
    fieldHint: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    inputRow: { flexDirection: "row", alignItems: "center" },
    atSign: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, paddingRight: 2 },
    input: { backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground },
    inputFlex: { flex: 1 },
    errorBox: { backgroundColor: "rgba(239,68,68,0.1)", borderWidth: 1, borderColor: "rgba(239,68,68,0.3)", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
    errorText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#f87171" },
    editButtons: { flexDirection: "row", gap: 10 },
    saveButton: { flex: 1, backgroundColor: colors.primary, borderRadius: colors.radius, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
    saveButtonText: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#09090f", textTransform: "uppercase", letterSpacing: 1 },
    cancelButton: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    cancelButtonText: { fontSize: 13, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1 },
    buttonDisabled: { opacity: 0.4 },

    signOutButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },
    signOutText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1 },

    prefCard: { backgroundColor: colors.card, borderRadius: colors.radius, borderWidth: 1, borderColor: colors.border, padding: 20 },
    prefTitle: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 2, marginBottom: 16 },
    prefRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    prefLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, textTransform: "uppercase", letterSpacing: 0.5 },
    prefSub: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    unitToggle: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.muted, borderRadius: 100, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 12 },
    unitText: { fontSize: 10, fontFamily: "Inter_700Bold", color: colors.mutedForeground, letterSpacing: 1 },
    unitSep: { fontSize: 10, color: colors.border },
    unitActive: { color: colors.primary },
  });
}
