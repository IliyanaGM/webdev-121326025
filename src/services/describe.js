export const FALLBACK = 'No suggestion right now, please write the description yourself';

export const defaultClient = {
  async generate(prompt) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim() === '') {
      throw new Error('GEMINI_API_KEY is not set');
    }
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const err = new Error(`HTTP error status ${response.status}`);
      err.status = response.status;
      throw err;
    }
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === 'string' ? text : '';
  }
};

export async function suggestDescription({ title, eventDate, place, notes }, { client = defaultClient, timeoutMs = 10000 } = {}) {
  const prompt = `Write a friendly description of at most 80 words for this club event, in plain text without Markdown. Reply with the description only.

Title: ${title}
Date: ${eventDate}
Place: ${place}
Notes: ${notes || ''}`;

  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error('Timeout'));
    }, timeoutMs);
  });

  try {
    const resultText = await Promise.race([
      client.generate(prompt),
      timeoutPromise
    ]);
    clearTimeout(timerId);

    if (typeof resultText !== 'string') {
      return { suggestion: null, message: FALLBACK };
    }

    const trimmed = resultText.trim();
    if (!trimmed) {
      return { suggestion: null, message: FALLBACK };
    }

    const words = trimmed.split(/\s+/);
    const suggestion = words.slice(0, 80).join(' ');
    if (!suggestion) {
      return { suggestion: null, message: FALLBACK };
    }

    return { suggestion };
  } catch (err) {
    clearTimeout(timerId);
    if (err.status !== undefined) {
      console.error('Model call failed', err.status);
    } else {
      console.error('Model call failed');
    }
    return { suggestion: null, message: FALLBACK };
  }
}
