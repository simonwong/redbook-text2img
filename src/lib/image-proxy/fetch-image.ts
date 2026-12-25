/** biome-ignore-all lint/performance/noAwaitInLoops: Redirects and stream reads must remain sequential and bounded. */
import { lookup } from "node:dns/promises";
import type { IncomingMessage } from "node:http";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { ImageImportError, maxImageBytes } from "../image-assets/errors";
import { imageType } from "../image-assets/image-type";
import { validateImageTarget } from "./policy";

const ipBrackets = /^\[|\]$/gu;

function aborted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) {
      stop();
    } else {
      signal.addEventListener("abort", stop, { once: true });
    }
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", stop));
  });
}

async function openImageResponse(
  source: string,
  ownHost: string,
  signal: AbortSignal
): Promise<IncomingMessage> {
  let current = source;
  for (let redirects = 0; ; redirects += 1) {
    const url = validateImageTarget(current, ownHost, undefined, redirects);
    const host = url.hostname.replace(ipBrackets, "");
    const family = isIP(host);
    const addresses = family
      ? [{ address: host, family }]
      : await aborted(lookup(host, { all: true }), signal);
    validateImageTarget(
      current,
      ownHost,
      addresses.map((entry) => entry.address),
      redirects
    );
    const [address] = addresses;
    const upstream = await aborted(
      new Promise<IncomingMessage>((resolve, reject) => {
        const request = (
          url.protocol === "https:" ? httpsRequest : httpRequest
        )(
          url,
          {
            agent: false,
            headers: { accept: "image/*", "accept-encoding": "identity" },
            lookup: (_hostname, options, callback) => {
              if (options.all) {
                callback(
                  null,
                  addresses.map((entry) => ({
                    address: entry.address,
                    family: entry.family,
                  }))
                );
              } else {
                callback(null, address.address, address.family);
              }
            },
            signal,
          },
          resolve
        );
        request.on("error", reject);
        request.end();
      }),
      signal
    );
    const status = upstream.statusCode ?? 502;
    if ([301, 302, 303, 307, 308].includes(status)) {
      const { location } = upstream.headers;
      upstream.destroy();
      if (!location) {
        throw new ImageImportError("FETCH_DENIED");
      }
      try {
        current = new URL(location, url).href;
      } catch (cause) {
        throw new ImageImportError("INVALID_ADDRESS", { cause });
      }
      continue;
    }
    if (status < 200 || status >= 300) {
      upstream.destroy();
      throw new ImageImportError("FETCH_DENIED");
    }
    return upstream;
  }
}

export async function fetchImage(
  source: string,
  ownHost: string,
  clientSignal: AbortSignal
) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new ImageImportError("TIMEOUT")),
    10_000
  );
  const signal = AbortSignal.any([clientSignal, controller.signal]);
  let upstream: IncomingMessage | undefined;
  try {
    upstream = await openImageResponse(source, ownHost, signal);
    if (!upstream.headers["content-type"]?.toLowerCase().startsWith("image/")) {
      throw new ImageImportError("NOT_IMAGE");
    }
    if (Number(upstream.headers["content-length"]) > maxImageBytes) {
      throw new ImageImportError("TOO_LARGE");
    }
    const iterator = upstream[Symbol.asyncIterator]();
    let prefix = Buffer.alloc(0);
    let ended = false;
    while (prefix.length < 64) {
      const next = await aborted(iterator.next(), signal);
      if (next.done) {
        ended = true;
        break;
      }
      prefix = Buffer.concat([prefix, Buffer.from(next.value)]);
      if (prefix.length > maxImageBytes) {
        throw new ImageImportError("TOO_LARGE");
      }
    }
    const contentType = imageType(
      prefix,
      upstream.headers["content-type"] ?? ""
    );
    const body = (async function* () {
      let total = prefix.length;
      try {
        if (signal.aborted) {
          throw signal.reason;
        }
        yield prefix;
        while (!ended) {
          const next = await aborted(iterator.next(), signal);
          if (next.done) {
            break;
          }
          const chunk = Buffer.from(next.value);
          total += chunk.length;
          if (total > maxImageBytes) {
            throw new ImageImportError("TOO_LARGE");
          }
          yield chunk;
        }
      } catch (error) {
        throw signal.aborted ? signal.reason : error;
      } finally {
        clearTimeout(timeout);
        upstream?.destroy();
      }
    })();
    return { body, contentType };
  } catch (error) {
    clearTimeout(timeout);
    upstream?.destroy();
    throw signal.aborted ? signal.reason : error;
  }
}
