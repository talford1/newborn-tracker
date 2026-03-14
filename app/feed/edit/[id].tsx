import { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, Alert, Keyboard, TouchableWithoutFeedback, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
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

type Settings = {
  defaultBottleOz?: string;
  defaultBreastSide?: BreastSide;
  defaultBreastMinutes?: string;
};

const FEEDS_KEY = "feeds:v2";
const SETTINGS_KEY = "settings:v1";

const QUICK_AGO = [0, 5, 10, 15, 30, 60];

export default function EditFeedingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [all, setAll] = useState<Feed[]>([]);
  const current = useMemo(() => all.find((f) => f.id === id), [all, id]);

  const [feedType, setFeedType] = useState<FeedType>("bottle");
  const [amountOz, setAmountOz] = useState("");
  const [breastSide, setBreastSide] = useState<BreastSide>("left");
  const [durationMin, setDurationMin] = useState("");
  const [notes, setNotes] = useState("");

  const [minutesAgo, setMinutesAgo] = useState<number>(0);
  const [customAgo, setCustomAgo] = useState<string>("");

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(FEEDS_KEY);
      const feeds: Feed[] = raw ? JSON.parse(raw) : [];
      setAll(feeds);
    })();
  }, []);

  useEffect(() => {
    if (!current) return;

    setFeedType(current.feedType);
    setAmountOz(current.amountOz || "");
    setBreastSide(current.breastSide || "left");
    setDurationMin(current.durationMin || "");
    setNotes(current.notes || "");

    // initialize minutesAgo from current.createdAt relative to now
    const diffMin = Math.max(0, Math.round((Date.now() - current.createdAt) / (60 * 1000)));
    // if it matches one of our chips, use it; otherwise put it in custom
    if (QUICK_AGO.includes(diffMin)) {
      setMinutesAgo(diffMin);
      setCustomAgo("");
    } else {
      setMinutesAgo(0);
      setCustomAgo(String(diffMin));
    }
  }, [current]);

  const computedMinutesAgo = () => {
    const custom = customAgo.trim() ? Number(customAgo) : NaN;
    if (!Number.isNaN(custom) && custom >= 0) return Math.floor(custom);
    return minutesAgo;
  };

  const updateSettingsRemember = async (patch: Partial<Settings>) => {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const cur: Settings = raw ? JSON.parse(raw) : {};
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...cur, ...patch }));
  };

  const SegButton = ({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
  }) => (
    <Pressable
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      style={{
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
        opacity: selected ? 1 : 0.6,
      }}
    >
      <Text style={{ fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );

  const Chip = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, opacity: selected ? 1 : 0.6 }}
    >
      <Text style={{ fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );

  const save = async () => {
    Keyboard.dismiss();

    if (!current) {
      Alert.alert("Not found", "This entry no longer exists.");
      router.back();
      return;
    }

    if (feedType === "bottle" && !amountOz.trim()) {
      Alert.alert("Missing amount", "Enter bottle amount in ounces (ex: 3.5).");
      return;
    }
    if (feedType === "breast" && !durationMin.trim()) {
      Alert.alert("Missing duration", "Enter duration in minutes (ex: 12).");
      return;
    }

    const ago = computedMinutesAgo();
    const createdAt = Date.now() - ago * 60 * 1000;

    const next = all.map((f) => {
      if (f.id !== current.id) return f;
      return {
        ...f,
        feedType,
        amountOz: feedType === "bottle" ? amountOz.trim() : undefined,
        breastSide: feedType === "breast" ? breastSide : undefined,
        durationMin: feedType === "breast" ? durationMin.trim() : undefined,
        notes: notes.trim(),
        createdAt,
      };
    });

    await AsyncStorage.setItem(FEEDS_KEY, JSON.stringify(next));

    // Remember into Settings too
    if (feedType === "bottle") {
      await updateSettingsRemember({ defaultBottleOz: amountOz.trim() });
    } else {
      await updateSettingsRemember({ defaultBreastSide: breastSide, defaultBreastMinutes: durationMin.trim() });
    }

    router.back();
  };

  if (!current) {
    return (
      <View style={{ flex: 1, padding: 16, gap: 10 }}>
        <Text style={{ fontSize: 20, fontWeight: "800" }}>Loading…</Text>
      </View>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 24, fontWeight: "800" }}>Edit Feeding</Text>

          <Text style={{ fontWeight: "700" }}>Time</Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {QUICK_AGO.map((m) => (
              <Chip
                key={m}
                label={m === 0 ? "Now" : `${m}m ago`}
                selected={!customAgo.trim() && minutesAgo === m}
                onPress={() => {
                  setCustomAgo("");
                  setMinutesAgo(m);
                }}
              />
            ))}
          </View>
          <TextInput
            value={customAgo}
            onChangeText={setCustomAgo}
            keyboardType="number-pad"
            placeholder="Custom minutes ago (optional)"
            style={{ borderWidth: 1, borderRadius: 10, padding: 12 }}
          />

          <Text style={{ fontWeight: "700" }}>Type</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <SegButton label="Bottle" selected={feedType === "bottle"} onPress={() => setFeedType("bottle")} />
            <SegButton label="Breast" selected={feedType === "breast"} onPress={() => setFeedType("breast")} />
          </View>

          {feedType === "bottle" ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontWeight: "700" }}>Amount (oz)</Text>
              <TextInput
                value={amountOz}
                onChangeText={setAmountOz}
                keyboardType="decimal-pad"
                style={{ borderWidth: 1, borderRadius: 10, padding: 12 }}
              />
            </View>
          ) : (
            <>
              <Text style={{ fontWeight: "700" }}>Side</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <SegButton label="Left" selected={breastSide === "left"} onPress={() => setBreastSide("left")} />
                <SegButton label="Right" selected={breastSide === "right"} onPress={() => setBreastSide("right")} />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontWeight: "700" }}>Duration (minutes)</Text>
                <TextInput
                  value={durationMin}
                  onChangeText={setDurationMin}
                  keyboardType="number-pad"
                  style={{ borderWidth: 1, borderRadius: 10, padding: 12 }}
                />
              </View>
            </>
          )}

          <View style={{ gap: 6 }}>
            <Text style={{ fontWeight: "700" }}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              style={{ borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 90, textAlignVertical: "top" }}
            />
          </View>

          <Pressable
            onPress={save}
            style={{ marginTop: 8, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "center" }}
          >
            <Text style={{ fontWeight: "900" }}>Save Changes</Text>
          </Pressable>
        </View>
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}
