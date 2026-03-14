import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Keyboard,
  TouchableWithoutFeedback,
  ScrollView,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

type DiaperType = "wet" | "dirty" | "both";

type Diaper = {
  id: string;
  diaperType: DiaperType;
  notes: string;
  createdAt: number;
};

type Settings = {
  defaultDiaperType?: DiaperType;
};

const KEY = "diapers:v1";
const SETTINGS_KEY = "settings:v1";

const QUICK_AGO = [0, 5, 10, 15, 30, 60];

function label(t: DiaperType) {
  return t === "wet" ? "Wet" : t === "dirty" ? "Dirty" : "Both";
}

export default function AddDiaperScreen() {
  const router = useRouter();

  const [diaperType, setDiaperType] = useState<DiaperType>("wet");
  const [notes, setNotes] = useState("");
  const [lastDiaper, setLastDiaper] = useState<Diaper | null>(null);

  const [minutesAgo, setMinutesAgo] = useState<number>(0);
  const [customAgo, setCustomAgo] = useState<string>("");

  useEffect(() => {
    (async () => {
      const settingsRaw = await AsyncStorage.getItem(SETTINGS_KEY);
      if (settingsRaw) {
        const s = JSON.parse(settingsRaw) as Settings;
        if (s.defaultDiaperType) setDiaperType(s.defaultDiaperType);
      }

      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        const diapers: Diaper[] = JSON.parse(raw);
        if (diapers.length > 0) setLastDiaper(diapers[0]);
      }
    })();
  }, []);

  const copyLast = () => {
    if (!lastDiaper) {
      Alert.alert("No previous diaper yet", "Save one diaper entry first, then you can copy it.");
      return;
    }
    setDiaperType(lastDiaper.diaperType);
    setNotes(lastDiaper.notes || "");
  };

  const computedMinutesAgo = () => {
    const custom = customAgo.trim() ? Number(customAgo) : NaN;
    if (!Number.isNaN(custom) && custom >= 0) return Math.floor(custom);
    return minutesAgo;
  };

  const save = async () => {
    Keyboard.dismiss();

    const ago = computedMinutesAgo();
    const createdAt = Date.now() - ago * 60 * 1000;

    const raw = await AsyncStorage.getItem(KEY);
    const diapers: Diaper[] = raw ? JSON.parse(raw) : [];

    diapers.unshift({
      id: Date.now().toString(),
      diaperType,
      notes: notes.trim(),
      createdAt,
    });

    await AsyncStorage.setItem(KEY, JSON.stringify(diapers));
    router.back();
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

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 24, fontWeight: "800" }}>Add Diaper</Text>

          <Pressable
            onPress={copyLast}
            style={{ padding: 12, borderRadius: 12, borderWidth: 1, alignItems: "center", opacity: lastDiaper ? 1 : 0.6 }}
          >
            <Text style={{ fontWeight: "900" }}>Copy Last Diaper</Text>
            <Text style={{ opacity: 0.7, marginTop: 4 }}>
              {lastDiaper ? label(lastDiaper.diaperType) : "No previous diaper yet"}
            </Text>
          </Pressable>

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
            <Text style={{ fontWeight: "900" }}>Save Diaper</Text>
          </Pressable>
        </View>
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}
