import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Variabel lingkungan server-only untuk "Tanya Data".
 * SvelteKit 3 membaca nilai dinamis saat runtime lewat `$app/env/private`
 * (padanan aman dari `$env/dynamic/private`; tidak pernah dikirim ke browser).
 */
export const variables = defineEnvVars({
	OPENCODE_API_KEY: {
		description: 'API key OpenCode Go (oc_sk_...); hanya diatur di server/Vercel, jangan pernah di-commit.',
		schema: (v) => (v ?? '').trim()
	},
	CHAT_MODEL: {
		description: 'Model DeepSeek via OpenCode Go. Default deepseek-v4.1-flash; alternatif deepseek-v4-pro.',
		schema: (v) => (v && v.trim()) || 'deepseek-v4.1-flash'
	},
	OPENCODE_GO_BASE_URL: {
		description: 'Base URL OpenCode Go. Default https://opencode.ai/inference/go/openai/v1.',
		schema: (v) => (v && v.trim()) || 'https://opencode.ai/inference/go/openai/v1'
	}
});
