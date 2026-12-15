function createWebTextDecoder(encoding: string): TextDecoder {
  const normalized = encoding.trim().toLowerCase();
  const label = normalized === "utf8" ? "utf-8" : normalized;
  try {
    return new TextDecoder(label);
  } catch {
    throw new Error(`Encoding not recognized: '${encoding}' not found.`);
  }
}

export function encodingExists(encoding: string): boolean {
  try {
    createWebTextDecoder(encoding);
    return true;
  } catch {
    return false;
  }
}

export function getDecoder(encoding: string) {
  const decoder = createWebTextDecoder(encoding);
  return {
    write(chunk: Uint8Array | Buffer): string {
      return decoder.decode(chunk, { stream: true });
    },
    end(): string {
      return decoder.decode();
    },
  };
}

export function getEncoder(encoding: string) {
  createWebTextDecoder(encoding);
  const encoder = new TextEncoder();
  return {
    write(str: string): Buffer {
      return Buffer.from(encoder.encode(str));
    },
    end(): Buffer | undefined {
      return undefined;
    },
  };
}

export function decode(buf: Uint8Array | Buffer, encoding: string): string {
  const decoder = createWebTextDecoder(encoding);
  return decoder.decode(buf);
}

export function encode(str: string, _encoding = "utf-8"): Buffer {
  return Buffer.from(str, "utf8");
}

export const supportsStreams = false;

const iconvShim = {
  encodingExists,
  getDecoder,
  getEncoder,
  decode,
  encode,
  supportsStreams,
};

export default iconvShim;
