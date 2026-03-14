import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  Keyboard,
  TouchableWithoutFeedback,
  ScrollView,
  Switch,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

type Settings = {
  babyName: string;
  remindersEnabled: boolean;
  remindFeedMinutes: string;
  remindDiaperMinutes: string;
  remindAwakeMinutes: string;
};

const SETTINGS_KEY = "settings:v1";

const DEFAULTS: Settings = {
  babyName: "",
  remindersEnabled: false,
  remindFeedMinutes: "180",
  remindDiaperMinutes: "120",
  remindAwakeMinutes: "90",
};

export default function SettingsScreen() {
  const router = useRouter();
  const [s, setS] = useState<Settings>(DEFAULTS);

  const load = async () => {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (raw) setS({ ...DEFAULTS, ...JSON.parse(raw) });
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    Keyboard.dismiss();
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    Alert.alert("Saved", "Settings updated.");
  };

  const sendTest = async () => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Test Reminder",
        body: "Notifications are working 🎉",
      },
      trigger: null,
    });
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, padding: 16, gap: 14 }}>
          <Text style={{ fontSize: 24, fontWeight: "800" }}>Settings</Text>

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontWeight: "800" }}>Enable reminders</Text>
            <Switch
              value={s.remindersEnabled}
              onValueChange={(v) => setS((p) => ({ ...p, remindersEnabled: v }))}
            />
          </View>

          <TextInput
            value={s.remindFeedMinutes}
            onChangeText={(v) => setS((p) => ({ ...p, remindFeedMinutes: v }))}
            keyboardType="number-pad"
            placeholder="Feed minutes"
            style={{ borderWidth: 1, padding: 10, borderRadius: 10 }}
          />

          <TextInput
            value={s.remindDiaperMinutes}
            onChangeText={(v) => setS((p) => ({ ...p, remindDiaperMinutes: v }))}
            keyboardType="number-pad"
            placeholder="Diaper minutes"
            style={{ borderWidth: 1, padding: 10, borderRadius: 10 }}
          />

          <TextInput
            value={s.remindAwakeMinutes}
            onChangeText={(v) => setS((p) => ({ ...p, remindAwakeMinutes: v }))}
            keyboardType="number-pad"
            placeholder="Awake minutes"
            style={{ borderWidth: 1, padding: 10, borderRadius: 10 }}
          />

          <Pressable onPress={save} style={{ padding: 14, borderWidth: 1, borderRadius: 12 }}>
            <Text style={{ fontWeight: "900", textAlign: "center" }}>Save</Text>
          </Pressable>

          <Pressable onPress={sendTest} style={{ padding: 14, borderWidth: 1, borderRadius: 12 }}>
            <Text style={{ fontWeight: "900", textAlign: "center" }}>
              Send Test Notification
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}
