import fs from 'node:fs';

export function isUsableCachedAudio(buffer: Buffer): boolean {
  return buffer.length > 60 && !buffer.toString('ascii', 0, Math.min(buffer.length, 80)).includes('VoiceYatra-Cached-Audio-Stub');
}

export function syncServerAudioToClient(serverFile: string, clientFile: string): boolean {
  try {
    const audio = fs.readFileSync(serverFile);
    if (!isUsableCachedAudio(audio)) return false;
    fs.copyFileSync(serverFile, clientFile);
    return true;
  } catch {
    return false;
  }
}
