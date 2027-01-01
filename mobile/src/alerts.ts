import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { PARTNER, PROJECT } from "./conf";

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

async function channels() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("updates", { name: PARTNER ? "Updates" : "Order updates", importance: Notifications.AndroidImportance.HIGH });
  if (PARTNER) await Notifications.setNotificationChannelAsync("new-orders", { name: "New orders", importance: Notifications.AndroidImportance.MAX, sound: "neworder.wav", vibrationPattern: [0, 400, 200, 400, 200, 400], lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC });
}
/** The address our server sends alerts to. Null on a simulator, before store setup, or when the person says no. */
export async function alertAddress(): Promise<string | null> {
  try {
    await channels();
    if (!Device.isDevice || !PROJECT) return null;
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
    return p.granted ? (await Notifications.getExpoPushTokenAsync({ projectId: PROJECT })).data : null;
  } catch { return null; }
}
