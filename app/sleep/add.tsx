import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Alert,
  Keyboard,
  TouchableWithoutFeedback,
  ScrollView,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { useRouter } from "expo-router";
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

function startOfTodayMs() {
  const d = new Date();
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

function roundTo15Minutes(mins: number) {
  return Math.round(mins / 15) * 15;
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

export default function AddSleepScreen() {
  const router = useRouter();

  const timeOptions = useMemo(() => {
    const out: { value: number; label: string }[] = [];
    for (let mins = 0; mins < 24 * 60; mins += 15) {
      out.push({ value: mins, label: labelFromMinutes(mins) });
    }
    return out;
  }, []);

  const now = new Date();
  const nowMinsRaw = now.getHours() * 60 + now.getMinutes();
  const nowMins = clampMins(roundTo15Minutes(nowMinsRaw));

  const [defaultSleepMin, setDefaultSleepMin] = useState<number>(60);
  const [lastSleep, setLastSleep] = useState<Sleep | null>(null);

  const [day, setDay] = useState<"today" | "yesterday">("today");
  const [startMins, setStartMins] = useState<number>(nowMins);
  const [endMins, setEndMins] = useState<number>(clampMins(nowMins + 60));
  const [notes, setNotes] = useState("");

  useEffect(() => {
    (async () => {
      const [settingsRaw, sleepsRaw] = await Promise.all([
        AsyncStorage.getItem(SETTINGS_KEY),
        AsyncStorage.getItem(KEY),
      ]);

      const s = settingsRaw ? (JSON.parse(settingsRaw) as Settings) : {};
      const n = Number(s.defaultSleepMinutes);
      if (!Number.isNaN(n) && n > 0 && n <= 12 * 60) setDefaultSleepMin(n);

      if (sleepsRaw) {
        const sleeps: Sleep[] = JSON.parse(sleepsRaw);
        if (sleeps.length > 0) setLastSleep(sleeps[0]);
      }
    })();
  }, []);

  useEffect(() => {
    setEndMins((prev) => (prev === clampMins(nowMins + 60) ? clampMins(nowMins + defaultSleepMin) : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultSleepMin]);

  const baseDayMs = useMemo(() => {
    const today = startOfTodayMs();
    return day === "today" ? today : today - 24 * 60 * 60 * 1000;
  }, [day]);

  const computed = useMemo(() => {
    const startAt = baseDayMs + startMins * 60 * 1000;
    let endAt = baseDayMs + endMins * 60 * 1000;
    if (endAt <= startAt) endAt += 24 * 60 * 60 * 1000;
    const durationMin = Math.round((endAt - startAt) / (60 * 1000));
    return { startAt, endAt, durationMin };
  }, [baseDayMs, startMins, endMins]);

  const SmallButton = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <Pressable
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, alignItems: "center" }}
    >
      <Text style={{ fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );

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
      style={{ flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: "center", opacity: selected ? 1 : 0.6 }}
    >
      <Text style={{ fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );

  const setStartNow = () => {
    setDay("today");
    setStartMins(nowMins);
    setEndMins(clampMins(nowMins + defaultSleepMin));
  };

  const setEndNow = () => {
    setDay("today");
    setEndMins(nowMins);
  };

  const setEndPlus = (delta: number) => setEndMins(clampMins(startMins + delta));

  const copyLast = () => {
    if (!lastSleep) {
      Alert.alert("No previous sleep yet", "Save one sleep entry first, then you can copy it.");
      return;
    }

    const todayStart = startOfTodayMs();
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;

    const base =
      lastSleep.startAt >= todayStart ? "today" :
      lastSleep.startAt >= yesterdayStart ? "yesterday" :
      "today";

    setDay(base);

    const baseMs = base === "today" ? todayStart : yesterdayStart;

    const startPick = clampMins(roundTo15Minutes(Math.round((lastSleep.startAt - baseMs) / (60 * 1000))));
    const endPickRaw = Math.round((lastSleep.endAt - baseMs) / (60 * 1000));
    const endPick = clampMins(roundTo15Minutes(((endPickRaw % (24 * 60)) + (24 * 60)) % (24 * 60)));

    setStartMins(startPick);
    setEndMins(endPick);
    setNotes(lastSleep.notes || "");
  };

  const save = async () => {
    Keyboard.dismiss();

    if (computed.durationMin <= 0) {
      Alert.alert("Invalid times", "End time must be after start time.");
      return;
    }
    if (computed.durationMin > 24 * 60) {
      Alert.alert("Too long", "That sleep duration seems too long. Double-check times.");
      return;
    }

    const raw = await AsyncStorage.getItem(KEY);
    const sleeps: Sleep[] = raw ? JSON.parse(raw) : [];

    sleeps.unshift({
      id: Date.now().toString(),
      startAt: computed.startAt,
      endAt: computed.endAt,
      durationMin: computed.durationMin,
      notes: notes.trim(),
      createdAt: Date.now(),
    });

    await AsyncStorage.setItem(KEY, JSON.stringify(sleeps));
    router.back();
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 24, fontWeight: "800" }}>Add Sleep</Text>

          <Pressable
            onPress={copyLast}
            style={{ padding: 12, borderRadius: 12, borderWidth: 1, alignItems: "center", opacity: lastSleep ? 1 : 0.6 }}
          >
            <Text style={{ fontWeight: "900" }}>Copy Last Sleep</Text>
            <Text style={{ opacity: 0.7, marginTop: 4 }}>
              {lastSleep ? fmtDuration(lastSleep.durationMin) : "No previous sleep yet"}
            </Text>
          </Pressable>

          <Text style={{ fontWeight: "700" }}>Quick</Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <SmallButton label={`Start = Now (+${defaultSleepMin})`} onPress={setStartNow} />
            <SmallButton label="End = Now" onPress={setEndNow} />
            <SmallButton label="End = +30" onPress={() => setEndPlus(30)} />
            <SmallButton label="End = +60" onPress={() => setEndPlus(60)} />
          </View>

          <Text style={{ fontWeight: "700" }}>Day</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <SegButton label="Today" selected={day === "today"} onPress={() => setDay("today")} />
            <SegButton label="Yesterday" selected={day === "yesterday"} onPress={() => setDay("yesterday")} />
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
            style={{ marginTop: 6, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "center" }}
          >
            <Text style={{ fontWeight: "900" }}>Save Sleep</Text>
          </Pressable>
        </View>
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}
