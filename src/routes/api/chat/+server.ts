import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { buatModel, apiKeyTersedia } from '../../../lib/server/model';
import { SYSTEM_PROMPT, buatTools, formatKonteks } from '../../../lib/server/assistant';
import { validasiPermintaan, sessionIdValid } from '../../../lib/server/validasi';

export const prerender = false;
export const config = { runtime: 'nodejs22.x', maxDuration: 60 };

function galat(pesan: string, status: number) {
	return Response.json({ error: pesan }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST({ request }: { request: Request }) {
	if (!apiKeyTersedia()) {
		return galat('Asisten belum dikonfigurasi: OPENCODE_API_KEY belum diatur di lingkungan server.', 503);
	}
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return galat('Permintaan tidak valid.', 400);
	}
	const cek = validasiPermintaan(body);
	if (!cek.ok) return galat(cek.error ?? 'Permintaan tidak valid.', 400);

	const sessionId = sessionIdValid(request.headers.get('x-chat-session'));
	try {
		const result = streamText({
			model: buatModel(sessionId),
			system: `${SYSTEM_PROMPT}\n\nKONTEKS TAMPILAN PENGGUNA SAAT INI (bila pengguna menyebut "di sini"/"wilayah ini", gunakan konteks ini):\n${formatKonteks(cek.konteks ?? {})}`,
			messages: await convertToModelMessages(cek.messages as any),
			tools: buatTools(),
			stopWhen: stepCountIs(12),
			temperature: 0.2,
			maxOutputTokens: 6000,
			abortSignal: request.signal
		});
		return result.toUIMessageStreamResponse({
			onError: (error: unknown) => {
				console.error('[tanya-data]', error instanceof Error ? error.message : String(error));
				return 'Maaf, asisten gagal menjawab. Coba lagi sebentar lagi.';
			}
		});
	} catch (e) {
		console.error('[tanya-data] gagal memulai stream:', e instanceof Error ? e.message : String(e));
		return galat('Asisten sedang tidak dapat dihubungi. Coba lagi sebentar lagi.', 502);
	}
}
