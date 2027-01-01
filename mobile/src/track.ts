import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { Alert } from "react-native";
import { BRAND, SITE } from "./conf";

const TASK = "trip", KEY = "trip-pass", TOLD = "trip-told";
let last = 0;
const stored = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

export async function stopTrip() {
  await SecureStore.deleteItemAsync(KEY);
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
}

/** Runs even when the screen is off. The server answers "stop" when the trip ends, so it can never go on by itself. */
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  const p = data?.locations?.at(-1);
  if (error || !p || Date.now() - last < 8000) return;
  last = Date.now();
  const pass = await SecureStore.getItemAsync(KEY);
  if (!pass) return stopTrip();
  try {
    const r = await fetch(SITE + "/api/runner/here", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + pass }, body: JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude }) });
    if (r.status === 401 || (r.ok && !((await r.json()) as { on: boolean }).on)) await stopTrip();
  } catch { /* No signal. The next point goes out when it returns. */ }
});

/** Says what is shared and why before the phone's own question appears. Both stores ask for this. */
const explain = () => new Promise<boolean>((ok) => Alert.alert("Share your location on trips?", "NextCorner Partner sends your location while you carry an order, even when the app is closed or your screen is off. Shoppers and your Corner Manager see it on a map. It stops when the trip ends.", [{ text: "Not now", style: "cancel", onPress: () => ok(false) }, { text: "Continue", onPress: () => ok(true) }], { cancelable: false }));

let starting = false;
export async function startTrip(pass: string): Promise<boolean> {
  if (starting) return true;
  starting = true;
  try {
    let p = await Location.getForegroundPermissionsAsync();
    if (!p.granted) {
      if (!(await SecureStore.getItemAsync(TOLD))) { if (!(await explain())) return false; await SecureStore.setItemAsync(TOLD, "1"); }
      p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) return false;
    }
    await SecureStore.setItemAsync(KEY, pass, stored);
    if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) return true;
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.High, timeInterval: 10000, distanceInterval: 0,
      pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true, activityType: Location.ActivityType.OtherNavigation,
      foregroundService: { notificationTitle: "You're on a trip", notificationBody: "Shoppers can see you coming. This stops when you deliver.", notificationColor: BRAND },
    });
    return true;
  } catch { return false; } finally { starting = false; }
}

export async function whereAmI(): Promise<{ lat: number; lng: number } | null> {
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return null;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  } catch { return null; }
}
