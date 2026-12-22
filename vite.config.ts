import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Bygger hele spillet til én HTML-fil, så det kan spilles offline og lægges som artifact.
export default defineConfig({
  plugins: [viteSingleFile()],
  test: { globals: true },
});
