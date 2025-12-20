import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import houdini from 'houdini/vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [houdini(), sveltekit(), tailwindcss()]
});
