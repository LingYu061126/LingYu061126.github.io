import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';

/**
 * 加封文章的默认密码。
 *
 * 可以在构建时通过环境变量覆盖：
 *   SOUL_POST_PASSWORD=your-password npm run build
 *
 * 注意：这里的密码只参与“构建时加密”，不会被打包进浏览器端 JS。
 * 如果源码仓库是公开的，请务必改用环境变量，否则密码会随源码一起公开。
 */
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
export const soulPostPassword =
  env.SOUL_POST_PASSWORD || process.env.SOUL_POST_PASSWORD || 'xiao2026A402';

export const SOUL_PBKDF2_ITERATIONS = 200_000;

export interface SoulPayload {
  v: 1;
  iterations: number;
  salt: string;
  iv: string;
  ct: string;
}

/**
 * 用 AES-256-GCM 加封一段已经渲染好的 HTML。
 * 浏览器端用 WebCrypto 的 PBKDF2 + AES-GCM 解开，因此未解锁时
 * 页面 HTML 里不会出现文章正文。
 */
export async function sealSoulHtml(
  html: string,
  password: string = soulPostPassword,
): Promise<SoulPayload> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = pbkdf2Sync(password, salt, SOUL_PBKDF2_ITERATIONS, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(html, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    v: 1,
    iterations: SOUL_PBKDF2_ITERATIONS,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    // WebCrypto 的 AES-GCM 要求认证标签直接拼在密文末尾
    ct: Buffer.concat([encrypted, tag]).toString('base64'),
  };
}
