/**
 * Vertex AI Gemini 3.1 Flash TTS — server-only.
 *
 * Ported from `classroom/lib/audio/tts-providers.ts` (generateGeminiTTS).
 * Returns a WAV-wrapped Uint8Array ready for <audio> playback.
 *
 * Auth resolution mirrors `lib/providers.ts`:
 *   1. GOOGLE_APPLICATION_CREDENTIALS (service-account JSON path)
 *   2. GOOGLE_VERTEX_API_KEY starting with "AIza" → Gemini API (not Vertex)
 *   3. ADC fallback via google-auth-library
 */

const DEFAULT_MODEL = 'gemini-3.1-flash-tts-preview';
const DEFAULT_VOICE = 'Kore';

export interface TtsResult {
  audio: Uint8Array;
  format: 'wav';
}

export async function synthesize(
  text: string,
  opts: { voice?: string; model?: string } = {},
): Promise<TtsResult> {
  const apiModel = opts.model ?? DEFAULT_MODEL;
  const voiceName = opts.voice ?? DEFAULT_VOICE;

  const aizaKey = process.env.GOOGLE_VERTEX_API_KEY;
  const project = process.env.GOOGLE_VERTEX_PROJECT;

  let url: string;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (aizaKey && aizaKey.startsWith('AIza')) {
    // TTS preview models aren't on Vertex's aiplatform endpoint — they live on
    // generativelanguage.googleapis.com. Vertex rejects AIza keys anyway.
    url = `https://generativelanguage.googleapis.com/v1beta/models/${apiModel}:generateContent?key=${aizaKey}`;
  } else {
    if (!project) {
      throw new Error(
        'Vertex TTS requires GOOGLE_VERTEX_PROJECT (or GOOGLE_VERTEX_API_KEY=AIza…). See .env.example.',
      );
    }
    let location = process.env.GOOGLE_VERTEX_LOCATION || 'us-central1';
    if (location === 'global') location = 'us-central1';
    url = `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${apiModel}:generateContent`;

    const pkg = 'google' + '-auth-library';
    const { GoogleAuth } = (await import(pkg)) as typeof import('google-auth-library');
    const authOptions: ConstructorParameters<typeof GoogleAuth>[0] = {
      scopes: 'https://www.googleapis.com/auth/cloud-platform',
      projectId: project,
    };
    const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (credentialsPath) authOptions.keyFile = credentialsPath;
    const auth = new GoogleAuth(authOptions);
    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    if (!tokenRes.token) throw new Error('Failed to mint Vertex access token via ADC');
    headers['Authorization'] = `Bearer ${tokenRes.token}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini TTS ${res.status}: ${errText.slice(0, 400)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } }>;
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find((p) => p.inlineData?.mimeType?.startsWith('audio/'));
  if (!audioPart?.inlineData?.data) {
    throw new Error('No audio returned from Gemini TTS');
  }

  const pcmBytes = Buffer.from(audioPart.inlineData.data, 'base64');
  const mime = (audioPart.inlineData.mimeType || '').toLowerCase();

  // Gemini returns raw PCM (audio/L16;codec=pcm;rate=24000). Wrap in a WAV header
  // so the browser's <audio> tag can decode it.
  const rateMatch = mime.match(/rate=(\d+)/i);
  const sampleRate = rateMatch?.[1] ? parseInt(rateMatch[1], 10) : 24000;
  const bitsPerSample = mime.includes('l24') ? 24 : 16;
  const byteDepth = bitsPerSample / 8;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBytes.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * byteDepth, 28);
  header.writeUInt16LE(byteDepth, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBytes.length, 40);

  return { audio: Buffer.concat([header, pcmBytes]), format: 'wav' };
}
