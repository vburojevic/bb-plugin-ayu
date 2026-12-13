// bb-plugin-ayu — frontend entry.
//
// The panel lives on the plugin's Settings page (Settings → Ayu), which most
// sessions never open. experimental_lazy keeps it, the bundled palettes and
// the Radix primitives in a separate chunk: every bb window evaluates only
// this registration at startup, and bb fetches the chunk once startup settles
// so the page still renders in its first frame.
import { definePluginApp, experimental_lazy } from "@get-bb/plugin-sdk/app";

const AyuPanel = experimental_lazy(() => import("./panel"));

export default definePluginApp((app) => {
  // Deliberately no navPanel: the panel lives on the plugin's Settings page
  // (Settings → Ayu) instead of taking a row in the app sidebar.
  app.slots.settingsSection({
    id: "palette",
    title: "Themes & palette",
    description:
      "Switch between the three ayu themes and copy any colour the palette publishes.",
    component: AyuPanel,
  });
});
