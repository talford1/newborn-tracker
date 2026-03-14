import { useCallback, useMemo, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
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

type DiaperType = "wet" | "dirty" | "both";
type Diaper = {
  id: string;
  diaperType: DiaperType;
  notes: string;
  createdAt: number;
};

type Sleep = {
  id: string;
  startAt: number;
  endAt: number;
  durationMin: number;
  notes: string;
  createdAt: number;
};

type Settings = {
  babyName?: string;
};

const FEEDS_KEY = "feeds:v2";
const DIAPERS_KEY = "diapers:v1";
const SLEEPS_KEY = "sleeps:v1";
const SETTINGS_KEY = "settings:v1";

function fmtDiaper(t: DiaperType) {
  return t === "wet" ? "Wet" : t === "dirty" ? "Dirty" : "Both";
}

function fmtDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function timeSince(ts?: number) {
  if (!ts) return "—";
  const diffMs = Date.now() - ts;
  const diffMin = Math.max(0, Math.round(diffMs / (60 * 1000)));

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;

  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  if (h < 24) return m ? `${h}h ${m}m ago` : `${h}h ago`;

  const d = Math.floor(h / 24);
  const hr = h % 24;
  return hr ? `${d}d ${hr}h ago` : `${d}d ago`;
}

function safeNewestByCreatedAt<T extends { createdAt: number }>(arr: T[]): T | undefined {
  if (!arr || arr.length === 0) return undefined;
  let newest = arr[0];
  for (const item of arr) if (item.createdAt > newest.createdAt) newest = item;
  return newest;
}

function sortNewestFirst<T extends { createdAt: number }>(arr: T[]): T[] {
  return [...(arr || [])].sort((a, b) => b.createdAt - a.createdAt);
}

export default function TodayScreen() {
  const router = useRouter();

  const [babyName, setBabyName] = useState<string>("");

  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [diapers, setDiapers] = useState<Diaper[]>([]);
  const [sleeps, setSleeps] = useState<Sleep[]>([]);

  const load = async () => {
    const [feedsRaw, diapersRaw, sleepsRaw, settingsRaw] = await Promise.all([
      AsyncStorage.getItem(FEEDS_KEY),
      AsyncStorage.getItem(DIAPERS_KEY),
      AsyncStorage.getItem(SLEEPS_KEY),
      AsyncStorage.getItem(SETTINGS_KEY),
    ]);

    setFeeds(feedsRaw ? JSON.parse(feedsRaw) : []);
    setDiapers(diapersRaw ? JSON.parse(diapersRaw) : []);
    setSleeps(sleepsRaw ? JSON.parse(sleepsRaw) : []);

    const s = settingsRaw ? (JSON.parse(settingsRaw) as Settings) : {};
    setBabyName((s.babyName || "").trim());
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const lastFeed = useMemo(() => safeNewestByCreatedAt(feeds), [feeds]);
  const lastDiaper = useMemo(() => safeNewestByCreatedAt(diapers), [diapers]);
  const lastSleep = useMemo(() => safeNewestByCreatedAt(sleeps), [sleeps]);

  const lastSleepSinceTs = lastSleep?.endAt ?? lastSleep?.createdAt;

  const feedTop3 = useMemo(() => sortNewestFirst(feeds).slice(0, 3), [feeds]);
  const diaperTop3 = useMemo(() => sortNewestFirst(diapers).slice(0, 3), [diapers]);
  const sleepTop3 = useMemo(() => sortNewestFirst(sleeps).slice(0, 3), [sleeps]);

  const Card = ({
    title,
    subtitle,
    right,
    onPress,
    children,
  }: {
    title: string;
    subtitle: string;
    right: string;
    onPress: () => void;
    children?: React.ReactNode;
  }) => (
    <View style={{ borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 }}>
      <Pressable onPress={onPress} style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Text style={{ fontSize: 18, fontWeight: "900" }}>{title}</Text>
          <Text style={{ fontSize: 14, fontWeight: "800", opacity: 0.75 }}>{right}</Text>
        </View>
        <Text style={{ opacity: 0.75 }}>{subtitle}</Text>
        <Text style={{ marginTop: 6, fontWeight: "800" }}>Tap to add</Text>
      </Pressable>

      {!!children && (
        <View style={{ borderTopWidth: 1, paddingTop: 10, gap: 8 }}>
          <Text style={{ fontWeight: "900", opacity: 0.75 }}>Last 3</Text>
          {children}
        </View>
      )}
    </View>
  );

  const Small = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: "center",
      }}
    >
      <Text style={{ fontWeight: "900" }}>{label}</Text>
    </Pressable>
  );

  const Row = ({ title, meta, onPress }: { title: string; meta: string; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 12,
        borderWidth: 1,
        gap: 4,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
        <Text style={{ fontWeight: "900", flex: 1 }} numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ opacity: 0.7, fontWeight: "800" }}>{meta}</Text>
      </View>
      <Text style={{ opacity: 0.7 }}>Tap to edit</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: "900" }}>
        {babyName ? `Today • ${babyName}` : "Today"}
      </Text>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Small label="+ Feed" onPress={() => router.push("/feed/add")} />
        <Small label="+ Diaper" onPress={() => router.push("/diaper/add")} />
        <Small label="+ Sleep" onPress={() => router.push("/sleep/add")} />
      </View>

      <View style={{ height: 6 }} />

      <Card
        title="Feeding"
        right={timeSince(lastFeed?.createdAt)}
        subtitle={
          lastFeed
            ? lastFeed.feedType === "bottle"
              ? `Last: Bottle • ${lastFeed.amountOz || "—"} oz`
              : `Last: Breast • ${lastFeed.breastSide || "—"} • ${lastFeed.durationMin || "—"} min`
            : "No feedings yet"
        }
        onPress={() => router.push("/feed/add")}
      >
        {feedTop3.length === 0 ? (
          <Text style={{ opacity: 0.7 }}>No feedings yet.</Text>
        ) : (
          feedTop3.map((f) => (
            <Row
              key={f.id}
              title={
                f.feedType === "bottle"
                  ? `Bottle • ${f.amountOz || "—"} oz`
                  : `Breast • ${f.breastSide || "—"} • ${f.durationMin || "—"} min`
              }
              meta={timeSince(f.createdAt)}
              onPress={() => router.push(`/feed/edit/${f.id}`)}
            />
          ))
        )}
      </Card>

      <Card
        title="Diaper"
        right={timeSince(lastDiaper?.createdAt)}
        subtitle={lastDiaper ? `Last: ${fmtDiaper(lastDiaper.diaperType)}` : "No diapers yet"}
        onPress={() => router.push("/diaper/add")}
      >
        {diaperTop3.length === 0 ? (
          <Text style={{ opacity: 0.7 }}>No diapers yet.</Text>
        ) : (
          diaperTop3.map((d) => (
            <Row
              key={d.id}
              title={`${fmtDiaper(d.diaperType)}${d.notes ? " • Notes" : ""}`}
              meta={timeSince(d.createdAt)}
              onPress={() => router.push(`/diaper/edit/${d.id}`)}
            />
          ))
        )}
      </Card>

      <Card
        title="Sleep"
        right={timeSince(lastSleepSinceTs)}
        subtitle={lastSleep ? `Last: ${fmtDuration(lastSleep.durationMin)}` : "No sleep yet"}
        onPress={() => router.push("/sleep/add")}
      >
        {sleepTop3.length === 0 ? (
          <Text style={{ opacity: 0.7 }}>No sleep yet.</Text>
        ) : (
          sleepTop3.map((s) => (
            <Row
              key={s.id}
              title={`${fmtDuration(s.durationMin)}${s.notes ? " • Notes" : ""}`}
              meta={timeSince(s.endAt ?? s.createdAt)}
              onPress={() => router.push(`/sleep/edit/${s.id}`)}
            />
          ))
        )}
      </Card>

      <Pressable
        onPress={load}
        style={{ padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "center" }}
      >
        <Text style={{ fontWeight: "900" }}>Refresh</Text>
      </Pressable>
    </View>
  );
}
