// In-memory stand-in for expo-file-system's new File/Paths API (harness only).
const files = new Map();
export const Paths = {document: '/tmp/doc', cache: '/tmp/cache', join: (...p) => p.join('/')};
export class File {
  constructor(...parts) { this.uri = parts.map((p) => (typeof p === 'string' ? p : p?.uri ?? '')).join('/'); this._v = files.get(this.uri) ?? null; }
  get exists() { return files.has(this.uri); }
  create() { if (!files.has(this.uri)) files.set(this.uri, ''); }
  write(v) { files.set(this.uri, String(v)); }
  text() { return files.get(this.uri) ?? ''; }
  delete() { files.delete(this.uri); }
  size() { return (files.get(this.uri) ?? '').length; }
}
export const documentDirectory = '/tmp/doc/', cacheDirectory = '/tmp/cache/';
export const getInfoAsync = async (u) => ({exists: files.has(u), uri: u, size: (files.get(u) ?? '').length});
export const readAsStringAsync = async (u) => files.get(u) ?? '';
export const writeAsStringAsync = async (u, v) => files.set(u, String(v));
export const makeDirectoryAsync = async () => {};
export const deleteAsync = async (u) => files.delete(u);
export const copyAsync = async () => {};
export const moveAsync = async () => {};
export const downloadAsync = async () => ({uri: '', status: 200});
export default {Paths, File, documentDirectory, cacheDirectory, getInfoAsync, readAsStringAsync, writeAsStringAsync, makeDirectoryAsync, deleteAsync, copyAsync, moveAsync, downloadAsync};
