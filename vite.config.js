import vercel from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: vercel({ runtime: 'nodejs22.x', maxDuration: 60 })
		})
	],
	server: { port: 5173 },
	preview: { port: 4173 }
});
