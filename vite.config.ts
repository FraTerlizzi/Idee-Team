import path from "path";
import fs from "fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// i dati restano file Markdown modificabili su GitHub: vengono copiati accanto al sito a ogni build
const copiaDati = () => ({
  name: "copia-dati",
  closeBundle() {
    fs.cpSync("dati", "dist/dati", { recursive: true });
    fs.copyFileSync("Idee video.md", "dist/Idee video.md");
  },
});

export default defineConfig({
  base: "./",
  plugins: [react(), copiaDati()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
