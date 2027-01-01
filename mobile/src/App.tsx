import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import WebView, { type WebViewMessageEvent } from "react-native-webview";
import { alertAddress } from "./alerts";
import { AGENT, BRAND, HOME, inside, PARTNER, SITE } from "./conf";
import { startTrip, stopTrip, whereAmI } from "./track";

SplashScreen.preventAutoHideAsync().catch(() => {});
const ours = (u: string) => u === SITE || u.startsWith(SITE + "/");
/** Razorpay's own pages must stay inside the app, or a payment would get lost halfway. */
const paying = (u: string) => /^https:\/\/([\w-]+\.)*razorpay\.com\//.test(u);
const pale = (rgb: string) => { const [r, g, b] = (rgb.match(/[\d.]+/g) ?? ["255", "255", "255"]).map(Number); return r * 0.3 + g * 0.59 + b * 0.11 > 150; };
const open = (u: string) => Linking.openURL(u).catch(() => {});

function Frame() {
  const web = useRef<WebView<object>>(null), edge = useSafeAreaInsets(), back = useRef(false), ready = useRef(false), here = useRef(SITE + HOME), next = useRef<string | null>(null);
  const [start, setStart] = useState<string | null>(null), [look, setLook] = useState({ top: BRAND, base: BRAND }), [broken, setBroken] = useState(false), [round, setRound] = useState(0), [keys, setKeys] = useState(0);
  const say = useCallback((d: object) => web.current?.injectJavaScript(`dispatchEvent(new CustomEvent("nc",{detail:${JSON.stringify(d).replace(/</g, "\\u003c")}}));true;`), []);
  const go = useCallback((u: unknown) => { const p = inside(u); if (!p) return; if (ready.current) say({ t: "open", url: p }); else next.current = p; }, [say]);

  // Open on the page the link or alert was about.
  useEffect(() => {
    (async () => {
      const tapped = Notifications.getLastNotificationResponse()?.notification.request.content.data?.url, link = await Linking.getInitialURL().catch(() => null);
      setStart(SITE + (inside(tapped) ?? inside(link) ?? HOME));
    })();
    const a = Notifications.addNotificationResponseReceivedListener((r) => go(r.notification.request.content.data?.url)), b = Linking.addEventListener("url", (e) => go(e.url)), c = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 9000);
    return () => { a.remove(); b.remove(); clearTimeout(c); };
  }, [go]);
  useEffect(() => { const s = BackHandler.addEventListener("hardwareBackPress", () => { if (!back.current) return false; web.current?.goBack(); return true; }); return () => s.remove(); }, []);
  // Android draws the app behind the keyboard, so make room for it.
  useEffect(() => { if (Platform.OS !== "android") return; const a = Keyboard.addListener("keyboardDidShow", (e) => setKeys(e.endCoordinates.height)), b = Keyboard.addListener("keyboardDidHide", () => setKeys(0)); return () => { a.remove(); b.remove(); }; }, []);

  async function heard(e: WebViewMessageEvent) {
    if (!ours(e.nativeEvent.url)) return;
    let d: { t?: string; on?: boolean; token?: string; path?: string; colour?: string; base?: string };
    try { d = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (d.t === "locate") say({ t: "here", ...(await whereAmI()) });
    if (d.t === "buzz") Haptics.selectionAsync().catch(() => {});
    if (d.t === "alerts") { const token = await alertAddress(); if (token) say({ t: "push", token }); }
    if (d.t === "track" && PARTNER) { if (d.on && /^[a-f0-9]{48}$/.test(d.token ?? "")) startTrip(d.token!); else if (!d.on) stopTrip().catch(() => {}); }
    if (d.t === "page") {
      setLook({ top: d.colour ?? "#ffffff", base: d.base ?? "#ffffff" });
      // A shop's phone on the counter must stay awake to ring for new orders.
      if (PARTNER && d.path === "/store") activateKeepAwakeAsync("desk").catch(() => {}); else deactivateKeepAwake("desk").catch(() => {});
    }
  }
  const retry = () => { setBroken(false); ready.current = false; setRound((n) => n + 1); };
  if (!start) return <View style={[s.fill, { backgroundColor: BRAND }]} />;
  return (
    <View style={[s.fill, { backgroundColor: broken ? "#ffffff" : look.top, paddingTop: edge.top }]}>
      <StatusBar style={broken || pale(look.top.startsWith("#") ? (look.top === "#ffffff" ? "255,255,255" : "0,0,0") : look.top) ? "dark" : "light"} />
      {broken ? (
        <View style={s.off} accessibilityLiveRegion="polite">
          <Text style={s.h}>No connection</Text><Text style={s.p}>Check your internet and try again. {PARTNER ? "Orders are safe on the server." : "Your Bag is safe."}</Text>
          <Pressable style={s.btn} accessibilityRole="button" onPress={retry}><Text style={s.bt}>Try again</Text></Pressable>
        </View>
      ) : (
        <View style={[s.fill, { backgroundColor: look.base, paddingBottom: Platform.OS === "android" ? edge.bottom + keys : 0 }]}>
          {/* decelerationRate must be a number: a word like "normal" closes the Android app at once. */}
          <WebView<object> key={round} ref={web} source={{ uri: round ? here.current : start }} style={{ flex: 1, backgroundColor: look.base }} applicationNameForUserAgent={AGENT}
            originWhitelist={["*"]} sharedCookiesEnabled domStorageEnabled setSupportMultipleWindows={false} allowsBackForwardNavigationGestures allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
            pullToRefreshEnabled={!PARTNER} contentInsetAdjustmentBehavior="never" decelerationRate={Platform.OS === "ios" ? 0.998 : undefined} overScrollMode="never" textZoom={100} webviewDebuggingEnabled={__DEV__}
            onMessage={heard}
            onShouldStartLoadWithRequest={(r) => {
              if (/^(about|blob|data):/.test(r.url) || r.isTopFrame === false) return true;
              if (!/^https?:/.test(r.url)) { open(r.url); return false; }
              // A bank's page reached from Razorpay may also stay. Every other site opens in its own app or browser.
              if (ours(r.url) || paying(r.url) || !ours(here.current)) return true;
              open(r.url); return false;
            }}
            onNavigationStateChange={(n) => { back.current = n.canGoBack; if (/^https?:/.test(n.url)) here.current = n.url; }}
            onLoadEnd={() => { SplashScreen.hideAsync().catch(() => {}); ready.current = true; if (next.current) { const u = next.current; next.current = null; setTimeout(() => say({ t: "open", url: u }), 600); } }}
            onError={() => { SplashScreen.hideAsync().catch(() => {}); setBroken(true); }}
            onContentProcessDidTerminate={retry} onRenderProcessGone={retry} />
        </View>
      )}
    </View>
  );
}
export default function App() { return <SafeAreaProvider><Frame /></SafeAreaProvider>; }

const s = StyleSheet.create({
  fill: { flex: 1 }, off: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 }, h: { fontSize: 24, fontWeight: "800", color: "#171b3a" }, p: { fontSize: 16, lineHeight: 23, color: "#5c6079", textAlign: "center" },
  btn: { marginTop: 12, backgroundColor: "#2b3ff2", borderRadius: 14, paddingVertical: 15, paddingHorizontal: 30 }, bt: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
