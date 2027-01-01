import type { ExpoConfig } from "expo/config";
import { type ConfigPlugin, withInfoPlist } from "expo/config-plugins";
import { existsSync } from "node:fs";
import projects from "./projects.json";

/** One codebase, two apps. APP_VARIANT picks which one is being built. */
const variant = process.env.APP_VARIANT === "partner" ? "partner" : "shopper", partner = variant === "partner";
const project = projects[variant], site = "nextcorner.in", ink = "#171b3a", blue = "#2b3ff2", art = (f: string) => `./assets/${f}`;
const google = process.env.GOOGLE_SERVICES_JSON ?? (existsSync("./google-services.json") ? "./google-services.json" : undefined);
const path = (p: string) => [{ scheme: "https", host: site, path: p }, { scheme: "https", host: site, pathPrefix: p + "/" }];

/** The background-task library asks iPhones for "fetch" time we never use. Apple rejects apps that ask for more than they need. */
const onlyWhatWeUse: ConfigPlugin = (c) => withInfoPlist(c, (x) => { if (partner) x.modResults.UIBackgroundModes = ["location"]; else delete x.modResults.UIBackgroundModes; return x; });

const config: ExpoConfig = {
  name: partner ? "NextCorner Partner" : "NextCorner",
  slug: partner ? "nextcorner-partner" : "nextcorner",
  version: "1.0.0",
  scheme: partner ? "nextcornerpartner" : "nextcorner",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: art(`${variant}-icon.png`),
  ...(project.owner ? { owner: project.owner } : {}),
  ios: {
    bundleIdentifier: partner ? "in.nextcorner.partner" : "in.nextcorner.shop",
    supportsTablet: partner,
    associatedDomains: [`applinks:${site}`],
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      LSApplicationQueriesSchemes: ["tel", "upi", "whatsapp", "comgooglemaps", "tez", "phonepe", "paytmmp"],
      ...(partner ? { NSCameraUsageDescription: "Take photos of your shop and your products.", NSPhotoLibraryUsageDescription: "Choose photos of your shop and your products." } : {}),
    },
  },
  android: {
    package: partner ? "in.nextcorner.partner" : "in.nextcorner.shop",
    adaptiveIcon: { foregroundImage: art("icon-front.png"), monochromeImage: art("icon-mono.png"), backgroundColor: partner ? ink : blue },
    ...(google ? { googleServicesFile: google } : {}),
    // Nothing below is used, so no store review has to ask about it.
    blockedPermissions: ["android.permission.RECORD_AUDIO", "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE", "android.permission.SYSTEM_ALERT_WINDOW", "android.permission.ACCESS_BACKGROUND_LOCATION"],
    intentFilters: [{ action: "VIEW", autoVerify: true, category: ["BROWSABLE", "DEFAULT"], data: (partner ? ["/store", "/runner", "/work"] : ["/orders", "/stores", "/item", "/category"]).flatMap(path) }],
  },
  plugins: [
    ["expo-splash-screen", { image: art("splash.png"), imageWidth: 210, backgroundColor: partner ? ink : blue }],
    ["expo-notifications", { icon: art("notice.png"), color: blue, defaultChannel: "updates", mode: "production", ...(partner ? { sounds: [art("neworder.wav")] } : {}) }],
    ["expo-location", {
      locationWhenInUsePermission: partner ? "Shoppers see you coming on a map while you carry their order, even when your screen is off. It stops when the trip ends. Stores use it once, to mark their shop on the map." : "Finds the shops around your corner and marks your door for the Runner.",
      locationAlwaysAndWhenInUsePermission: false, locationAlwaysPermission: false, motionUsagePermission: false, locationFullAccuracyPermission: false,
      isIosBackgroundLocationEnabled: partner, isAndroidForegroundServiceEnabled: partner, ...(partner ? { androidForegroundServiceIcon: art("notice.png") } : {}),
    }],
    ["expo-secure-store", { faceIDPermission: false }],
    onlyWhatWeUse as never,
  ],
  extra: { variant, site: "https://" + site, eas: project.projectId ? { projectId: project.projectId } : {} },
};
export default config;
