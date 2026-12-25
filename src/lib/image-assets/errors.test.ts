import { expect, it } from "vitest";
import {
  ImageBatchError,
  ImageImportError,
  imageImportErrorCode,
  imageImportErrors,
  imageInputError,
  isImageImportErrorCode,
} from "./errors";

it("映射批量错误、导入错误与未知错误到可读提示", () => {
  expect(imageInputError(new ImageBatchError("a.png：图片过大"))).toBe(
    "a.png：图片过大"
  );
  expect(imageInputError(new ImageImportError("TOO_LARGE"))).toBe(
    imageImportErrors.TOO_LARGE.message
  );
  expect(imageInputError(new Error("boom"))).toBe(
    "图片无法读取或存入，请换一张图片重试"
  );
  expect(imageImportErrorCode(new ImageImportError("TIMEOUT"))).toBe("TIMEOUT");
  expect(imageImportErrorCode(new Error("other"))).toBe("FETCH_DENIED");
  expect(isImageImportErrorCode("NOT_IMAGE")).toBe(true);
  expect(isImageImportErrorCode("UNKNOWN")).toBe(false);
});
