import type { ConfigContext, ExpoConfig } from "expo/config";

const appConfig = ({ config }: ConfigContext) =>
  ({
    ...config,
    android: {
      adaptiveIcon: {
        backgroundColor: "#1F104A",
        foregroundImage: "./assets/icon-light.png",
      },
      package: "your.bundle.identifier",
    },
    backgroundColor: "#09090B",
    experiments: {
      reactCompiler: true,
      typedRoutes: true,
    },
    icon: "./assets/icon-light.png",
    ios: {
      bundleIdentifier: "your.bundle.identifier",
      icon: {
        dark: "./assets/icon-dark.png",
        light: "./assets/icon-light.png",
      },
      supportsTablet: true,
    },
    name: "expo",
    orientation: "portrait",
    plugins: [
      ["expo-navigation-bar", { enforceContrast: false, style: "light" }],
      "expo-router",
      "expo-secure-store",
      "expo-web-browser",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#09090B",
          image: "./assets/icon-dark.png",
        },
      ],
    ],
    scheme: "expo",
    slug: "expo",
    userInterfaceStyle: "dark",
    version: "0.1.0",
  }) satisfies ExpoConfig;

export default appConfig;
