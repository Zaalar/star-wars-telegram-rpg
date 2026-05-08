import { useState } from 'react';
import type { ChatMessage } from '../types';
import { Button } from '../components/ui';
import { useI18n } from '../i18n';

export function ChatScreen({
  planetName,
  messages,
  onSend,
  sending,
}: {
  planetName: string;
  messages: ChatMessage[];
  onSend: (message: string) => Promise<void>;
  sending: boolean;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState('');

  async function send() {
    const message = draft.trim();
    if (!message) {
      return;
    }
    setDraft('');
    await onSend(message);
  }

  return (
    <div>
      <div className="section-title" style={{ marginTop: 0 }}>{planetName} · {t('chat.local')}</div>
      <div className="chat-list">
        {messages.map((message) => (
          <div className="chat-message" key={message.id}>
            <div className="chat-avatar">{(message.characterName ?? '?').slice(0, 2).toUpperCase()}</div>
            <div>
              <strong className="accent">{message.characterName ?? `#${message.characterId}`}</strong>
              <div>{message.message}</div>
              <div className="muted" style={{ fontSize: 10 }}>{new Date(message.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="chat-input-area">
        <input className="input" value={draft} maxLength={280} placeholder={t('chat.placeholder')} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && void send()} />
        <Button onClick={() => void send()} disabled={sending}>{sending ? t('chat.sending') : t('chat.send')}</Button>
      </div>
    </div>
  );
}
