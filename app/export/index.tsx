import { useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, Alert } from "react-native";
import * as Clipboard from "expo-clipboard";
import AsyncStorage from "@react-native-async-storage/async-storage";

const FEEDS_KEY = "feeds:v2";
const DIAPERS_KEY = "diapers:v1";
const SLEEPS_KEY = "sleeps:v1";

function esc(v: any) {
  const s = String(v ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toIso(ms: number) {
  try {
    return new Date(ms).toISOString();
  } catch {
    return "";
  }
}

export default function ExportScreen() {
  const [feedsCsv, setFeedsCsv] = useState("");
  const [diapersCsv, setDiapersCsv] = useState("");
  const [sleepsCsv, setSleepsCsv] = useState("");

  const load = async () => {
    const [fRaw, dRaw, sRaw] = await Promise.all([
      AsyncStorage.getItem(FEEDS_KEY),
      AsyncStorage.getItem(DIAPERS_KEY),
      AsyncStorage.getItem(SLEEPS_KEY),
    ]);

    const feeds = fRaw ? JSON.parse(fRaw) : [];
    const diapers = dRaw ? JSON.parse(dRaw) : [];
    const sleeps = sRaw ? JSON.parse(sRaw) : [];

    const feedsHeader = ["id","createdAt","createdAtISO","feedType","amountOz","breastSide","durationMin","notes"];
    const feedsRows = feeds.map((x: any) => [
      esc(x.id),
      esc(x.createdAt),
      esc(toIso(x.createdAt)),
      esc(x.feedType),
      esc(x.amountOz ?? ""),
      esc(x.breastSide ?? ""),
      esc(x.durationMin ?? ""),
      esc(x.notes ?? ""),
    ].join(","));
    setFeedsCsv([feedsHeader.join(","), ...feedsRows].join("\n"));

    const diapersHeader = ["id","createdAt","createdAtISO","diaperType","notes"];
    const diapersRows = diapers.map((x: any) => [
      esc(x.id),
      esc(x.createdAt),
      esc(toIso(x.createdAt)),
      esc(x.diaperType),
      esc(x.notes ?? ""),
    ].join(","));
    setDiapersCsv([diapersHeader.join(","), ...diapersRows].join("\n"));

    const sleepsHeader = ["id","startAt","startAtISO","endAt","endAtISO","durationMin","notes","createdAt"];
    const sleepsRows = sleeps.map((x: any) => [
      esc(x.id),
      esc(x.startAt),
      esc(toIso(x.startAt)),
      esc(x.endAt),
      esc(toIso(x.endAt)),
      esc(x.durationMin),
      esc(x.notes ?? ""),
      esc(x.createdAt),
    ].join(","));
    setSleepsCsv([sleepsHeader.join(","), ...sleepsRows].join("\n"));
  };

  useEffect(() => {
    load();
  }, []);

  const copy = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text || "");
    Alert.alert("Copied", `${label} CSV copied to clipboard.`);
  };

  const Box = ({ title, value, onCopy }: { title: string; value: string; onCopy: () => void }) => (
    <View style={{ borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text style={{ fontSize: 18, fontWeight: "900" }}>{title}</Text>
        <Pressable onPress={onCopy} style={{ paddingVertical: 8, paddingHorizontal: 10, borderWidth: 1, borderRadius: 10 }}>
          <Text style={{ fontWeight: "900" }}>Copy</Text>
        </Pressable>
      </View>
      <ScrollView horizontal style={{ maxHeight: 220 }}>
        <Text style={{ fontFamily: "Menlo", fontSize: 12 }}>{value || "No data yet"}</Text>
      </ScrollView>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Text style={{ fontSize: 24, fontWeight: "900" }}>Export</Text>
      <Text style={{ opacity: 0.7 }}>Copy CSV and paste into Notes, Google Sheets, or Excel.</Text>

      <Pressable onPress={load} style={{ padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "center" }}>
        <Text style={{ fontWeight: "900" }}>Refresh Export Data</Text>
      </Pressable>

      <Box title="Feeds (CSV)" value={feedsCsv} onCopy={() => copy(feedsCsv, "Feeds")} />
      <Box title="Diapers (CSV)" value={diapersCsv} onCopy={() => copy(diapersCsv, "Diapers")} />
      <Box title="Sleeps (CSV)" value={sleepsCsv} onCopy={() => copy(sleepsCsv, "Sleeps")} />
    </ScrollView>
  );
}
