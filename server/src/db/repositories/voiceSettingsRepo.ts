import { getDb } from '../connection.js';

export interface VoiceSettingsRecord {
  ttsProvider: 'sarvam';
  model: string;
  selectedSpeaker: string;
  pace: number;
}

export function getDefaultVoiceSettings(): VoiceSettingsRecord {
  return {
    ttsProvider: 'sarvam',
    model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    selectedSpeaker: (process.env.SARVAM_TTS_SPEAKER || 'priya').toLowerCase().trim(),
    pace: 1.0
  };
}

export function getVoiceSettings(userId?: string): VoiceSettingsRecord {
  const defaults = getDefaultVoiceSettings();
  if (!userId) return defaults;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT tts_provider, model, selected_speaker, pace
       FROM voice_settings
       WHERE user_id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return defaults;

  return {
    ttsProvider: 'sarvam',
    model: String(row.model || defaults.model),
    selectedSpeaker: String(row.selected_speaker || defaults.selectedSpeaker),
    pace: Number(row.pace ?? defaults.pace)
  };
}

export function upsertVoiceSettings(
  userId: string,
  patch: {
    selectedSpeaker?: string;
    pace?: number;
    model?: string;
  }
): VoiceSettingsRecord {
  const db = getDb();
  const current = getVoiceSettings(userId);
  const next: VoiceSettingsRecord = {
    ttsProvider: 'sarvam',
    model: patch.model ?? current.model,
    selectedSpeaker: patch.selectedSpeaker ?? current.selectedSpeaker,
    pace: patch.pace ?? current.pace
  };
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO voice_settings (user_id, tts_provider, model, selected_speaker, pace, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       tts_provider = excluded.tts_provider,
       model = excluded.model,
       selected_speaker = excluded.selected_speaker,
       pace = excluded.pace,
       updated_at = excluded.updated_at`
  ).run(userId, next.ttsProvider, next.model, next.selectedSpeaker, next.pace, now);

  return next;
}
