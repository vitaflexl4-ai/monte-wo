import {randomUUID as uuidv4, webcrypto} from "node:crypto";
export const getRandomBytes = (n) => new Uint8Array(webcrypto.getRandomValues(new Uint8Array(n)));
export const getRandomBytesAsync = async (n) => getRandomBytes(n);
export const randomUUID = () => uuidv4();
export const digestStringAsync = async (_alg, data) => Buffer.from(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(String(data)))).toString('hex');
export const CryptoDigestAlgorithm = {SHA256: 'SHA-256'};
export const CryptoEncoding = {HEX: 'hex'};
export default {getRandomBytes, getRandomBytesAsync, randomUUID, digestStringAsync, CryptoDigestAlgorithm, CryptoEncoding};
