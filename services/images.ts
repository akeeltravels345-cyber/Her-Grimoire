/**
 * Practice images: local-first storage with cloud mirroring.
 *
 * Problems this solves:
 *  1. Stored absolute file:// paths embed the iOS app-container UUID, which
 *     changes on every app update, orphaning every saved image. Images are
 *     now referred to by a stable ref (`gimg://<filename>`) and resolved
 *     against the CURRENT document directory at render time. Legacy absolute
 *     paths are resolved the same way, so no data migration is needed.
 *  2. Images never reached other devices. Each saved image is queued for
 *     upload to Supabase storage (sigils bucket, practice/<userId>/ folder);
 *     the resulting public URL is written to a synced filename -> URL map, so
 *     a fresh device that pulls the practice can still show every image.
 *  3. On web there is no document directory: uploads go straight to Supabase
 *     and the remote URL is stored directly.
 */

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, supabaseReady } from './supabaseClient';
import { ensureUserId, syncedSetItem } from './practiceSync';

const REMOTE_MAP_KEY = 'grimoire_image_remote';     // synced: filename -> public URL
const UPLOAD_QUEUE_KEY = 'grimoire_image_uploads';  // local: filenames awaiting upload
const BUCKET = 'sigils';

export const GIMG_SCHEME = 'gimg://';

// ── local file location ─────────────────────────────────────────────────────

let FileSystem: any = null;
if (Platform.OS !== 'web') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  FileSystem = require('expo-file-system/legacy');
}

export function imagesDir(): string | null {
  if (!FileSystem?.documentDirectory) return null;
  return `${FileSystem.documentDirectory}grimoire_images/`;
}

/** Filename from any stored form: gimg:// ref, legacy absolute path, or plain name. */
export function imageFileName(stored: string | undefined | null): string | null {
  if (!stored) return null;
  if (stored.startsWith(GIMG_SCHEME)) return stored.slice(GIMG_SCHEME.length);
  const marker = 'grimoire_images/';
  const i = stored.lastIndexOf(marker);
  if (i >= 0) return stored.slice(i + marker.length);
  return null;
}

// Cached remote map so resolution stays synchronous for render paths.
let remoteMap: Record<string, string> = {};
let initialized = false;

export async function initImageResolver(): Promise<void> {
  try {
    remoteMap = JSON.parse((await AsyncStorage.getItem(REMOTE_MAP_KEY)) || '{}');
  } catch { remoteMap = {}; }
  initialized = true;
}

async function rememberRemote(fileName: string, url: string) {
  // Merge with whatever is stored right now: a pull from another device may
  // have replaced the blob since we cached it, and losing its entries would
  // orphan that device's images here.
  let stored: Record<string, string> = {};
  try { stored = JSON.parse((await AsyncStorage.getItem(REMOTE_MAP_KEY)) || '{}'); } catch {}
  remoteMap = { ...stored, ...remoteMap, [fileName]: url };
  await syncedSetItem(REMOTE_MAP_KEY, JSON.stringify(remoteMap));
}

/**
 * Turn a stored image value into a displayable URI.
 *  - gimg:// refs and legacy grimoire_images paths resolve to the current
 *    document directory on native; on web (or when the local copy cannot
 *    exist) they fall back to the synced remote URL.
 *  - http(s)/data URIs pass through untouched.
 */
export function resolveImageUri(stored: string | undefined | null): string | undefined {
  if (!stored) return undefined;
  const fileName = imageFileName(stored);
  if (!fileName) return stored; // http(s), data:, content:// etc.
  const dir = imagesDir();
  if (dir) return `${dir}${fileName}`;
  return remoteMap[fileName] || (stored.startsWith(GIMG_SCHEME) ? undefined : stored);
}

/** The remote URL for a stored ref, if one is known (used as an error fallback). */
export function remoteImageUri(stored: string | undefined | null): string | undefined {
  const fileName = imageFileName(stored);
  return fileName ? remoteMap[fileName] : undefined;
}

// ── cloud mirroring ──────────────────────────────────────────────────────────

async function readQueue(): Promise<string[]> {
  try { return JSON.parse((await AsyncStorage.getItem(UPLOAD_QUEUE_KEY)) || '[]'); } catch { return []; }
}

async function writeQueue(q: string[]): Promise<void> {
  await AsyncStorage.setItem(UPLOAD_QUEUE_KEY, JSON.stringify(q)).catch(() => {});
}

export async function queueImageUpload(fileName: string): Promise<void> {
  const q = await readQueue();
  if (!q.includes(fileName)) { q.push(fileName); await writeQueue(q); }
  flushImageUploads().catch(() => {});
}

let flushing = false;

/** Upload queued images to Supabase storage. Safe to call often; no-ops offline. */
export async function flushImageUploads(): Promise<void> {
  if (flushing || Platform.OS === 'web') return;
  flushing = true;
  try {
    const q = await readQueue();
    if (q.length === 0) return;
    if (!supabaseReady) return;
    const userId = await ensureUserId();
    if (!userId) return;
    const dir = imagesDir();
    if (!dir) return;
    const remaining: string[] = [];
    for (const fileName of q) {
      try {
        if (remoteMap[fileName]) continue; // already mirrored
        const info = await FileSystem.getInfoAsync(`${dir}${fileName}`);
        if (!info.exists) continue; // deleted before it ever uploaded
        const base64 = await FileSystem.readAsStringAsync(`${dir}${fileName}`, { encoding: 'base64' });
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        const path = `practice/${userId}/${fileName}`;
        const { error } = await supabase.storage.from(BUCKET).upload(path, bytes.buffer, {
          contentType: 'image/jpeg',
          upsert: true,
        });
        if (error) { remaining.push(fileName); continue; }
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
        if (data?.publicUrl) rememberRemote(fileName, data.publicUrl);
      } catch {
        remaining.push(fileName);
      }
    }
    await writeQueue(remaining);
  } finally {
    flushing = false;
  }
}

/** Web only: upload a picked image blob directly and return its public URL. */
export async function uploadImageBlobWeb(blobUri: string, fileName: string): Promise<string | null> {
  try {
    if (!supabaseReady) return null;
    const userId = await ensureUserId();
    if (!userId) return null;
    const blob = await fetch(blobUri).then(r => r.blob());
    const path = `practice/${userId}/${fileName}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
      contentType: blob.type || 'image/jpeg',
      upsert: true,
    });
    if (error) return null;
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    if (data?.publicUrl) { rememberRemote(fileName, data.publicUrl); return data.publicUrl; }
    return null;
  } catch {
    return null;
  }
}

export function imageResolverReady(): boolean {
  return initialized;
}
