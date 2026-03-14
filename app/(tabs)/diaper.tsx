import { View, Text, Pressable, FlatList, Alert } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type DiaperType = "wet" | "dirty" | "both";

type Diaper = {
  id: string;
  diaperType: DiaperType;
  notes: string;
  createdAt: number;
};

const KEY = "diapers:v1";

export default function DiaperScreen() {
  const router = useRouter();
  const [diapers, setDiapers] = useState<Diaper[]>([]);

  const load = async () => {
    const raw = await AsyncStorage.getItem(KEY);
    setDiapers(raw ? JSON.parse(raw) : []);
  };

  const remove = async (id: string) => {
    const next = diapers.filter((d) => d.id !== id);
    setDiapers(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const label = (t: DiaperType) => (t === "wet" ? "Wet" : t === "dirty" ? "Dirty" : "Both");

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 24, fontWeight: "700" }}>Diapers</Text>
        <Pressable
          onPress={() => router.push("/diaper/add")}
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1 }}
        >
          <Text style={{ fontWeight: "600" }}>+ Add</Text>
        </Pressable>
      </View>

      <Text style={{ opacity: 0.6 }}>Tap to edit • long-press to delete.</Text>

      <FlatList
        data={diapers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/diaper/edit/${item.id}`)}
            onLongPress={() => {
              Alert.alert("Delete diaper entry?", label(item.diaperType), [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => remove(item.id) },
              ]);
            }}
            style={{ padding: 12, borderWidth: 1, borderRadius: 12 }}
          >
            <Text style={{ fontSize: 18, fontWeight: "800" }}>{label(item.diaperType)}</Text>
            <Text style={{ marginTop: 4, opacity: 0.7 }}>
              {new Date(item.createdAt).toLocaleString()}
            </Text>
            {!!item.notes && <Text style={{ marginTop: 8 }}>{item.notes}</Text>}
          </Pressable>
        )}
        ListEmptyComponent={<Text>No diapers yet. Tap “+ Add”.</Text>}
      />
    </View>
  );
}
