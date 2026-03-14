import { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, TextInput, Alert, Keyboard, TouchableWithoutFeedback, ScrollView } from "react-native";
import { Picker } from "@react-native-picker/picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Sleep = {
  id: string;
  startAt: number;
  endAt: number;
  durationMin: number;
  notes: string;
  createdAt: number;
};

type Settings = {
  defaultSleepMinutes?: string;
};

const KEY = "sleeps:v1";
const SETTINGS_KEY = "settings:v1";

function startOfDayMs(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function labelFromMinutes(mins: number) {
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12raw = h24 % 12;
  const h12 = h12raw === 0 ? 12 : h12raw;
  return `${h12}:${pad2(m)} ${ampm}`;
}

function clampMins(mins: number) {
  return Math.max(0, Math.min(24 * 60 - 15, mins));
}

function fmtDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return `${h}h ${m}m`;
}

export default function EditSleepScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const timeOptions = useMemo(() => {
    const out: { value: number; label: string }[] = [];
    for (let mins = 0; mins < 24 * 60; mins += 15) {
      out.push({ value: mins, label: labelFromMinutes(mins) });
    }
    return out;
  }, []);

  const [all, setAll] = useState<Sleep[]>([]);
  const current = useMemo(() => all.find((s) => s.id === id), [all, id]);

  const [defaultSleepMin, setDefaultSleepMin] = useState<number>(60);

  const [baseDayMs, setBaseDayMs] = useState<number>(startOfDayMs(Date.now()));
  const [startMins, setStartMins] = useState<number>(0);
  const [endMins, setEndMins] = useState<number>(60);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    (async () => {
      const [raw, settingsRaw] = await Promise.all([
        AsyncStorage.getItem(KEY),
        AsyncStorage.getItem(SETTINGS_KEY),
      ]);
      const sleeps: Sleep[] = raw ? JSON.parse(raw) : [];
      setAll(sleeps);

      const s = settingsRaw ? (JSON.parse(settingsRaw) as Settings) : {};
      const n = Number(s.defaultSleepMinutes);
      if (!Number.isNaN(n) && n > 0 && n <= 12 * 60) setDefaultSleepMin(n);
    })();
  }, []);

  useEffect(() => {
    if (!current) return;

    // Use the start date as the base day
    const base = startOfDayMs(current.startAt);
    setBaseDayMs(base);

    const startMinutes = Math.round((current.startAt - base) / (60 * 1000));
    let endMinutes = Math.round((current.endAt - base) / (60 * 1000));

    // If it crossed midnight, endMinutes will be > 1440
    // We store picker value as within 0..1439, and keep crossing logic in compute
    const startPick = clampMins(Math.round(startMinutes / 15) * 15);
    const endPick = clampMins(Math.round((endMinutes % (24 * 60)) / 15) * 15);

    setStartMins(startPick);
    setEndMins(endPick);
    setNotes(current.notes || "");
  }, [current]);

  const computed = useMemo(() => {
    const startAt = baseDayMs + startMins * 60 * 1000;
    let endAt = baseDayMs + endMins * 60 * 1000;
    if (endAt <= startAt) endAt += 24 * 60 * 60 * 1000;
    const durationMin = Math.round((endAt - startAt) / (60 * 1000));
    return { startAt, endAt, durationMin };
  }, [baseDayMs, startMins, endMins]);

  const SmallButton = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
      }}
    >
      <Text style={{ fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );

  const setEndPlus = (delta: number) => setEndMins(clampMins(startMins + delta));

  const save = async () => {
    Keyboard.dismiss();
    if (!current) {
      Alert.alert("Not found", "This entry no longer exists.");
      router.back();
      return;
    }
    if (computed.durationMin <= 0) {
      Alert.alert("Invalid times", "End time must be after start time.");
      return;
    }
    if (computed.durationMin > 24 * 60) {
      Alert.alert("Too long", "That sleep duration seems too long. Double-check times.");
      return;
    }

    const next = all.map((s) =>
      s.id === current.id
        ? {
            ...s,
            startAt: computed.startAt,
            endAt: computed.endAt,
            durationMin: computed.durationMin,
            notes: notes.trim(),
          }
        : s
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
          <Text style={{ fontSize: 24, fontWeight: "800" }}>Edit Sleep</Text>

          <Text style={{ fontWeight: "700" }}>Quick</Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <SmallButton label="End = +30" onPress={() => setEndPlus(30)} />
            <SmallButton label="End = +60" onPress={() => setEndPlus(60)} />
            <SmallButton label={`End = +${defaultSleepMin}`} onPress={() => setEndPlus(defaultSleepMin)} />
          </View>

          <View style={{ borderWidth: 1, borderRadius: 12, overflow: "hidden" }}>
            <Text style={{ padding: 12, fontWeight: "700" }}>Start</Text>
            <Picker selectedValue={startMins} onValueChange={(v) => setStartMins(Number(v))}>
              {timeOptions.map((t) => (
                <Picker.Item key={`s-${t.value}`} label={t.label} value={t.value} />
              ))}
            </Picker>
          </View>

          <View style={{ borderWidth: 1, borderRadius: 12, overflow: "hidden" }}>
            <Text style={{ padding: 12, fontWeight: "700" }}>End</Text>
            <Picker selectedValue={endMins} onValueChange={(v) => setEndMins(Number(v))}>
              {timeOptions.map((t) => (
                <Picker.Item key={`e-${t.value}`} label={t.label} value={t.value} />
              ))}
            </Picker>
          </View>

          <Text style={{ fontSize: 18, fontWeight: "800" }}>
            Duration: {fmtDuration(computed.durationMin)}
          </Text>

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
            <Text style={{ fontWeight: "800" }}>Save Changes</Text>
          </Pressable>
        </View>
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}
