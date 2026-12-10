// Authenticated encryption for secrets stored in MongoDB (e.g. the AI API key).
// The key is derived from JWT_SECRET, so rotating JWT_SECRET requires
// re-entering stored secrets.
import crypto from 'node:crypto';
import { env } from '../config/environment.js';

const key = () => crypto.createHash('sha256').update(`secret-box:${env.JWT_SECRET}`).digest();

export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

// Returns null when the value cannot be decrypted (wrong key or corrupt data).
export function decryptSecret(payload) {
  try {
    const [iv, tag, data] = payload.split('.').map((p) => Buffer.from(p, 'base64'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
