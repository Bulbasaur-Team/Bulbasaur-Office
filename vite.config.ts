import { defineConfig } from "vite";
import { deckPack } from "./scripts/deck-pack";

export default defineConfig({
  base: "/Bulbasaur-Office/",
  server: { open: true },
  plugins: [deckPack()],
  build: {
    target: "es2020",
    rollupOptions: { input: { main: "index.html", deck: "deck.html" } },
  },
});
