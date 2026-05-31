/** Format autopilot payload for external channels (Telegram, email, etc.) */
export function formatNotificationBody(s: {
  message?: string;
  summary?: string;
  current_status?: string;
}): string {
  if (s.message?.trim()) {
    return s.message.trim();
  }
  const parts: string[] = [];
  if (s.summary) {
    parts.push(`Summary\n${s.summary}`);
  }
  if (s.current_status) {
    parts.push(`Current Status\n${s.current_status}`);
  }
  return parts.join('\n\n');
}

export const REPLY_FOOTER =
  'Reply with instructions, or `1` to continue.';
