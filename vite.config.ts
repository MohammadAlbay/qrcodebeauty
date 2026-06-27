import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    // Generates TypeScript .d.ts declaration files
    dts({ include: ["src"], outDir: "dist" }),
  ],
  build: {
    // THIS is what stops Vite from looking for index.html
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "QRCodeBeauty",
      fileName: "qrcodebeauty",
      formats: ["es", "cjs"],
    },
    emptyOutDir: true,
  },
});
