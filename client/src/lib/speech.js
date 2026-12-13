/**
 * Formats assistant responses for natural Hindi/Hinglish speech output.
 * Converts rupee amounts (e.g. ₹2,450 or ₹204.17) and strips markdown/JSON artifacts.
 */
export function formatTextForSpeech(text) {
  if (!text || typeof text !== 'string') return '';

  // Remove any fenced code or JSON blocks
  let cleaned = text.replace(/```[\s\S]*?```/g, ' ');

  // Convert currency amounts like ₹2,450 or ₹204.17 into natural spoken rupees/paise
  cleaned = cleaned.replace(/₹\s*([\d,]+)(?:\.(\d{1,2}))?/g, (_match, whole, paise) => {
    const num = whole.replace(/,/g, '');
    if (paise && Number(paise) > 0) {
      return `${num} rupaye ${Number(paise)} paise`;
    }
    return `${num} rupaye`;
  });

  // Strip markdown formatting characters
  cleaned = cleaned
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s*[-•]\s+/g, ', ')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleaned;
}

export function selectPreferredHindiVoice(voices = []) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  return (
    voices.find((v) => v.lang?.toLowerCase() === 'hi-in') ||
    voices.find((v) => v.lang?.toLowerCase().startsWith('hi')) ||
    voices.find((v) => v.lang?.toLowerCase() === 'en-in') ||
    null
  );
}
