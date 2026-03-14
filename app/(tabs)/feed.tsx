import { View, Text, Pressable, FlatList, Alert } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type FeedType = "bottle" | "breast";
type BreastSide = "left" | "right";

type Feed = {
  id: string;
  feedType: FeedType;
  amountOz?: string;
  breastSide?: BreastSide;
  durationMin?: string;
  notes: string;
  createdAt: number;
};

const KEY = "feeds:v2";

export default function FeedScreen() {
  const router = useRouter();
  const [feeds, setFeeds] = useState<Feed[]>([]);

  const loadFeeds = async () => {
    const raw = await AsyncStorage.getItem(KEY);
    setFeeds(raw ? JSON.parse(raw) : []);
  };

  const deleteFeed = async (id: string) => {
    const next = feeds.filter((f) => f.id !== id);
    setFeeds(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  };

  useFocusEffect(
    useCallback(() => {
      loadFeeds();
    }, [])
  );

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 24, fontWeight: "700" }}>Feedings</Text>
        <Pressable
          onPress={() => router.push("/feed/add")}
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1 }}
        >
          <Text style={{ fontWeight: "600" }}>+ Add</Text>
        </Pressable>
      </View>

      <Text style={{ opacity: 0.6 }}>Tap to edit • long-press to delete.</Text>

      <FlatList
        data={feeds}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        renderItem={({ item }) => {
          const title =
            item.feedType === "bottle"
              ? `Bottle • ${item.amountOz || "—"} oz`
              : `Breast • ${item.breastSide || "—"} • ${item.durationMin || "—"} min`;

          return (
            <Pressable
              onPress={() => router.push(`/feed/edit/${item.id}`)}
              onLongPress={() => {
                Alert.alert("Delete feeding?", title, [
                  { text: "Cancel", style: "cancel" },
                  { text: "Delete", style: "destructive", onPress: () => deleteFeed(item.id) },
                ]);
              }}
              style={{ padding: 12, borderWidth: 1, borderRadius: 12 }}
            >
              <Text style={{ fontSize: 18, fontWeight: "700" }}>{title}</Text>
              <Text style={{ marginTop: 4, opacity: 0.7 }}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
              {!!item.notes && <Text style={{ marginTop: 8 }}>{item.notes}</Text>}
            </Pressable>
          );
        }}
        ListEmptyComponent={<Text>No feedings yet. Tap “+ Add”.</Text>}
      />
    </View>
  );
}
