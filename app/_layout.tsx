import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

const SETTINGS_KEY = "settings:v1";
const FEEDS_KEY = "feeds:v2";
const DIAPERS_KEY = "diapers:v1";
const SLEEPS_KEY = "sleeps:v1";

const LAST_NOTIFIED_FEED = "reminders:lastNotified:feed";
const LAST_NOTIFIED_DIAPER = "reminders:lastNotified:diaper";
const LAST_NOTIFIED_AWAKE = "reminders:lastNotified:awake";

// Don't spam: minimum minutes between same reminder
const COOLDOWN_MIN = 30;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function minutesSince(ts?: number) {
  if (!ts) return Infinity;
  return Math.max(0, Math.round((Date.now() - ts) / (60 * 1000)));
}

async function getNewestCreatedAt(key: string): Promise<number | undefined> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return undefined;
  const arr = JSON.parse(raw);
  if (!Array.isArray(arr) || arr.length === 0) return undefined;

  // safest: find max createdAt
  let max = arr[0]?.createdAt ?? 0;
  for (const x of arr) {
    if (typeof x?.createdAt === "number" && x.createdAt > max) max = x.createdAt;
  }
  return max || undefined;
}

async function getNewestSleepEndAt(): Promise<number | undefined> {
  const raw = await AsyncStorage.getItem(SLEEPS_KEY);
  if (!raw) return undefined;
  const arr = JSON.parse(raw);
  if (!Array.isArray(arr) || arr.length === 0) return undefined;

  // we use endAt if available, else createdAt
  let best = (arr[0]?.endAt ?? arr[0]?.createdAt) ?? 0;
  for (const x of arr) {
    const t = (typeof x?.endAt === "number" ? x.endAt : undefined) ?? (typeof x?.createdAt === "number" ? x.createdAt : undefined) ?? 0;
    if (t > best) best = t;
  }
  return best || undefined;
}

async function maybeNotify(kind: "feed" | "diaper" | "awake", title: string, body: string) {
  const key =
    kind === "feed" ? LAST_NOTIFIED_FEED :
    kind === "diaper" ? LAST_NOTIFIED_DIAPER :
    LAST_NOTIFIED_AWAKE;

  const lastRaw = await AsyncStorage.getItem(key);
  const last = lastRaw ? Number(lastRaw) : 0;
  const mins = minutesSince(last);

  if (mins < COOLDOWN_MIN) return;

  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: null, // fire immediately
  });

  await AsyncStorage.setItem(key, String(Date.now()));
}

async function checkReminders() {
  const settingsRaw = await AsyncStorage.getItem(SETTINGS_KEY);
  const s = settingsRaw ? JSON.parse(settingsRaw) : {};

  if (!s?.remindersEnabled) return;

  const feedLimit = Number(s.remindFeedMinutes);
  const diaperLimit = Number(s.remindDiaperMinutes);
  const awakeLimit = Number(s.remindAwakeMinutes);

  const lastFeedAt = await getNewestCreatedAt(FEEDS_KEY);
  const lastDiaperAt = await getNewestCreatedAt(DIAPERS_KEY);
  const lastSleepEndAt = await getNewestSleepEndAt();

  // Feed overdue?
  if (!Number.isNaN(feedLimit) && feedLimit > 0) {
    const mins = minutesSince(lastFeedAt);
    if (mins >= feedLimit) {
      await maybeNotify("feed", "Feeding reminder", `No feed logged in ${mins} minutes.`);
    }
  }

  // Diaper overdue?
  if (!Number.isNaN(diaperLimit) && diaperLimit > 0) {
    const mins = minutesSince(lastDiaperAt);
    if (mins >= diaperLimit) {
      await maybeNotify("diaper", "Diaper reminder", `No diaper logged in ${mins} minutes.`);
    }
  }

  // Awake too long? (time since last sleep ended)
  if (!Number.isNaN(awakeLimit) && awakeLimit > 0) {
    const mins = minutesSince(lastSleepEndAt);
    if (mins >= awakeLimit) {
      await maybeNotify("awake", "Awake too long", `Baby has been awake about ${mins} minutes.`);
    }
  }
}

export default function RootLayout() {
  const intervalRef = useRef<any>(null);

  useEffect(() => {
    (async () => {
      // Ask permission on first run
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") {
        await Notifications.requestPermissionsAsync();
      }

      // Run immediately on launch
      await checkReminders();

      // Run every 60 seconds while app is open
      intervalRef.current = setInterval(checkReminders, 60 * 1000);

      // Run whenever app becomes active again
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") checkReminders();
      });

      return () => {
        sub.remove();
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    })();
  }, []);

  return (
    <>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
