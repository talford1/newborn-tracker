import { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, Alert, Keyboard, TouchableWithoutFeedback, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

type DiaperType = "wet" | "dirty" | "both";

type Diaper = {
  id: string;
  diaperType: DiaperType;
  notes: string;
  createdAt: number;
};

const KEY = "diapers:v1";
const QUICK_AGO = [0, 5, 10, 15, 30, 60];

function label(t: DiaperType) {
  return t === "wet" ? "Wet" : t === "dirty" ? "Dirty" : "Both";
}

export default function EditDiaperScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [all, setAll] = useState<Diaper[]>([]);
  const current = useMemo(() => all.find((d) => d.id === id), [all, id]);

  const [diaperType, setDiaperType] = useState<DiaperType>("wet");
  const [notes, setNotes] = useState("");

  const [minutesAgo, setMinutesAgo] = useState<number>(0);
  const [customAgo, setCustomAgo] = useState<string>("");

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(KEY);
      const diapers: Diaper[] = raw ? JSON.parse(raw) : [];
      setAll(diapers);
    })();
  }, []);

  useEffect(() => {
    if (!current) return;
    setDiaperType(current.diaperType);
    setNotes(current.notes || "");

    const diffMin = Math.max(0, Math.round((Date.now() - current.createdAt) / (60 * 1000)));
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

  const SegButton = ({
    label: text,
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
      <Text style={{ fontWeight: "800" }}>{text}</Text>
    </Pressable>
  );

  const Chip = ({ label: text, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, opacity: selected ? 1 : 0.6 }}
    >
      <Text style={{ fontWeight: "800" }}>{text}</Text>
    </Pressable>
  );

  const save = async () => {
    Keyboard.dismiss();
    if (!current) {
      Alert.alert("Not found", "This entry no longer exists.");
      router.back();
      return;
    }

    const ago = computedMinutesAgo();
    const createdAt = Date.now() - ago * 60 * 1000;

    const next = all.map((d) =>
      d.id === current.id ? { ...d, diaperType, notes: notes.trim(), createdAt } : d
    );

    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    router.back();
  };

  if (!current) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Text style={{ fontSize: 20, fontWeight: "800" }}>Loading…</Text>
      </View>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 24, fontWeight: "800" }}>Edit Diaper</Text>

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
            <SegButton label="Wet" selected={diaperType === "wet"} onPress={() => setDiaperType("wet")} />
            <SegButton label="Dirty" selected={diaperType === "dirty"} onPress={() => setDiaperType("dirty")} />
            <SegButton label="Both" selected={diaperType === "both"} onPress={() => setDiaperType("both")} />
          </View>

          <Text style={{ opacity: 0.6 }}>Current: {label(current.diaperType)} • {new Date(current.createdAt).toLocaleString()}</Text>

          <View style={{ gap: 6 }}>
            <Text style={{ fontWeight: "700" }}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional…"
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
