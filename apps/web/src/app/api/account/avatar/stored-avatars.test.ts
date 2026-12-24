import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, mock, test } from "node:test";
import { Files } from "files-sdk";
import { memory } from "files-sdk/memory";

import { avatarPrefix, removeAvatars } from "#/app/api/account/avatar/stored-avatars.ts";

const USER = "user-1";
const MINUTE_MS = 60 * 1000;

const store = () => {
  const adapter = memory();
  const files = new Files({ adapter });

  const upload = async (userId = USER) => {
    const key = `${avatarPrefix(userId)}${randomUUID()}.png`;
    await files.upload(key, new Blob(["png"]));

    return key;
  };

  return { files, keys: () => [...adapter.raw.keys()], upload };
};

const urlOf = (key: string) => `https://store.public.blob.vercel-storage.com/${key}`;

const uploadedMinutesAgo = async (minutes: number, upload: () => Promise<string>) => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() - minutes * MINUTE_MS });

  try {
    return await upload();
  } finally {
    mock.timers.reset();
  }
};

describe("removeAvatars", () => {
  test("a removal keeps an upload whose picture is not saved yet", async () => {
    const { files, keys, upload } = store();
    const current = await upload();
    const uploading = await upload();

    await removeAvatars(files, USER, { replaced: urlOf(current) });

    assert.deepEqual(keys(), [uploading]);
  });

  test("a replacement deletes the picture it replaced and keeps its own", async () => {
    const { files, keys, upload } = store();
    const replaced = await upload();
    const saved = await upload();

    await removeAvatars(files, USER, { keepKey: saved, replaced: urlOf(replaced) });

    assert.deepEqual(keys(), [saved]);
  });

  test("sweeps uploads nobody saved once they are past the grace period", async () => {
    const { files, keys, upload } = store();
    await uploadedMinutesAgo(6, upload);
    const recent = await uploadedMinutesAgo(4, upload);
    const saved = await uploadedMinutesAgo(6, upload);

    await removeAvatars(files, USER, { keepKey: saved, replaced: null });

    assert.deepEqual(keys().toSorted(), [recent, saved].toSorted());
  });

  test("leaves another person's pictures alone", async () => {
    const { files, keys, upload } = store();
    const theirs = await uploadedMinutesAgo(6, async () => await upload("user-2"));

    await removeAvatars(files, USER, { replaced: urlOf(theirs) });

    assert.deepEqual(keys(), [theirs]);
  });
});
