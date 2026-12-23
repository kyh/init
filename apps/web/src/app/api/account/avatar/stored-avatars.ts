import type { Files } from "files-sdk";

export const avatarPrefix = (userId: string) => `avatars/${userId}/`;

const SWEEP_GRACE_MS = 5 * 60 * 1000;

interface Removal {
  /** The upload that is now the profile picture. */
  keepKey?: string;
  /** The profile picture until now, as a URL. */
  replaced: string | null | undefined;
}

/**
 * Deletes the picture that `user.image` no longer names, and uploads nobody saved. Call it only
 * once the new `user.image` is stored. An upload inside the grace period may be another request's,
 * about to be saved, so it stays until a later sweep.
 */
export const removeAvatars = async (
  files: Files,
  userId: string,
  { keepKey, replaced }: Removal,
) => {
  const cutoff = Date.now() - SWEEP_GRACE_MS;
  const stale: string[] = [];

  for await (const { key, lastModified = 0 } of files.listAll({ prefix: avatarPrefix(userId) })) {
    if (key !== keepKey && (lastModified < cutoff || replaced?.endsWith(`/${key}`) === true)) {
      stale.push(key);
    }
  }

  if (stale.length > 0) {
    await files.delete(stale);
  }
};
