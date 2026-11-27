import { defineConfig } from 'vite'; import react from '@vitejs/plugin-react'; import { resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const directory = resolve(fileURLToPath(new URL('.', import.meta.url)));
export default defineConfig({ plugins: [react()], root: directory, base: './', server: { port: 3001, proxy: { '/api': 'http://localhost:3000' } }, build: { outDir: resolve(directory, '..'), emptyOutDir: false } });
