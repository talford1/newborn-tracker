import { View, Text, Pressable, FlatList, Alert } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Sleep = {
  id: string;
  startAt: number;
  endAt: number;
  durationMin: number;
  notes: string;
  createdAt: number;
};

const KEY = "sleeps:v1";

function fmt(dtMs: number) {
  return new Date(dtMs).toLocaleString();
}

function fmtDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return `${h}h ${m}m`;
}

export default function SleepScreen() {
  const router = useRouter();
  const [sleeps, setSleeps] = useState<Sleep[]>([]);

  const load = async () => {
    const raw = await AsyncStorage.getItem(KEY);
    setSleeps(raw ? JSON.parse(raw) : []);
  };

  const remove = async (id: string) => {
    const next = sleeps.filter((s) => s.id !== id);
    setSleeps(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 24, fontWeight: "700" }}>Sleep</Text>
        <Pressable
          onPress={() => router.push("/sleep/add")}
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1 }}
        >
          <Text style={{ fontWeight: "600" }}>+ Add</Text>
        </Pressable>
      </View>

      <Text style={{ opacity: 0.6 }}>Tap to edit • long-press to delete.</Text>

      <FlatList
        data={sleeps}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/sleep/edit/${item.id}`)}
            onLongPress={() => {
              Alert.alert("Delete sleep entry?", fmtDuration(item.durationMin), [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => remove(item.id) },
              ]);
            }}
            style={{ padding: 12, borderWidth: 1, borderRadius: 12 }}
          >
            <Text style={{ fontSize: 18, fontWeight: "800" }}>
              {fmtDuration(item.durationMin)}
            </Text>
            <Text style={{ marginTop: 6 }}>Start: {fmt(item.startAt)}</Text>
            <Text>End: {fmt(item.endAt)}</Text>
            {!!item.notes && <Text style={{ marginTop: 8 }}>{item.notes}</Text>}
          </Pressable>
        )}
        ListEmptyComponent={<Text>No sleep yet. Tap “+ Add”.</Text>}
      />
    </View>
  );
}
