// Lee el .txt o el .zip exportado de WhatsApp. Con .zip solo se descomprime el .txt: las fotos y
// audios del zip se saltan sin cargarse en memoria (importa si la persona exportó "con archivos").

import { Unzip, UnzipInflate, UnzipPassThrough } from "fflate";

export const MAX_TEXT_BYTES = 150 * 1024 * 1024;

export type ChatFileErrorCode = "too_big" | "no_chat_in_zip" | "empty" | "read_failed";

export class ChatFileError extends Error {
  code: ChatFileErrorCode;
  constructor(code: ChatFileErrorCode) {
    super(code);
    this.code = code;
  }
}

async function isZip(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
}

async function readZipText(file: Blob): Promise<string> {
  const reader = file.stream().getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let found = false;
  let finished = false;
  let failure: ChatFileError | null = null;

  const unzip = new Unzip();
  unzip.register(UnzipInflate);
  unzip.register(UnzipPassThrough);
  unzip.onfile = (f) => {
    if (found || !/\.txt$/i.test(f.name)) return; // los demás archivos del zip no se leen
    found = true;
    f.ondata = (err, chunk, final) => {
      if (err) {
        failure = new ChatFileError("read_failed");
        return;
      }
      size += chunk.length;
      if (size > MAX_TEXT_BYTES) {
        failure = new ChatFileError("too_big");
        return;
      }
      chunks.push(chunk);
      if (final) finished = true;
    };
    f.start();
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (value) unzip.push(value, false);
    if (failure || finished) break;
    if (done) {
      unzip.push(new Uint8Array(0), true);
      break;
    }
  }
  void reader.cancel().catch(() => {});
  if (failure) throw failure;
  if (!found) throw new ChatFileError("no_chat_in_zip");

  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return new TextDecoder("utf-8").decode(out);
}

/** Devuelve el texto del chat a partir de un .txt o un .zip. */
export async function readChatText(file: Blob): Promise<string> {
  if (file.size === 0) throw new ChatFileError("empty");
  try {
    if (await isZip(file)) return await readZipText(file);
    if (file.size > MAX_TEXT_BYTES) throw new ChatFileError("too_big");
    return await file.text();
  } catch (e) {
    if (e instanceof ChatFileError) throw e;
    throw new ChatFileError("read_failed");
  }
}
