import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { OPENCODE_API_KEY, CHAT_MODEL, OPENCODE_GO_BASE_URL } from '$app/env/private';

export function apiKeyTersedia(): boolean {
	return OPENCODE_API_KEY.length > 0;
}

export function buatModel(sessionId: string) {
	if (!apiKeyTersedia()) {
		throw new Error('OPENCODE_API_KEY belum diatur');
	}
	const provider = createOpenAICompatible({
		name: 'opencode-go',
		baseURL: OPENCODE_GO_BASE_URL,
		apiKey: OPENCODE_API_KEY,
		headers: {
			'x-opencode-session': sessionId,
			'User-Agent': 'lopi-pkb/1.0'
		}
	});
	return provider.chatModel(CHAT_MODEL);
}
