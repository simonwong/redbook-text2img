"use client";

import { Image02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent, CSSProperties } from "react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPopover } from "@/components/ui/color-popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type {
  RenderStyle,
  StyleConfiguration,
} from "@/lib/style-system/style-system";
import { formatGradientBackground } from "@/lib/style-system/style-system";
import type { UpdateConfigurationResult } from "@/store/theme";
import { processBackgroundImageFile } from "./background-image";
import { BackgroundSwatch } from "./background-swatch";
import { backgroundColorPresets } from "./color-presets";
import { GradientPresetRow } from "./gradient-preset-row";
import { GradientStopRow } from "./gradient-stop-row";

type BackgroundChoice = StyleConfiguration["background"];
type CustomGradient = Extract<BackgroundChoice, { kind: "custom-gradient" }>;
type GradientDirection = CustomGradient["direction"];

interface BackgroundPickerProps {
  isThemeBackground: boolean;
  labelledBy: string;
  onChange: (background: BackgroundChoice) => UpdateConfigurationResult;
  onResetToTheme: () => void;
  themeFrost?: RenderStyle["frost"];
  themePreviewStyle: CSSProperties;
  value: BackgroundChoice;
}

const quotaErrorMessage = "本地存储空间不足，请删除部分自定义主题后重试";

const defaultSolidColor = "#ffffff";
const defaultGradient: CustomGradient = {
  direction: "diagonal",
  from: "#e0e7ff",
  kind: "custom-gradient",
  to: "#fef3c7",
};

const gradientDirectionOptions = (
  [
    ["vertical", "上下"],
    ["horizontal", "左右"],
    ["diagonal", "对角"],
  ] as const
).map(([value, label]) => ({ label, value }));

const gradientDirectionLabelId = "gradient-direction-label";

export const BackgroundPicker = ({
  isThemeBackground,
  labelledBy,
  onChange,
  onResetToTheme,
  themeFrost,
  themePreviewStyle,
  value,
}: BackgroundPickerProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();

  const solidColor = value.kind === "solid" ? value.color : defaultSolidColor;
  const gradient = value.kind === "custom-gradient" ? value : defaultGradient;

  const openFileDialog = () => fileInputRef.current?.click();

  const applyBackground = (background: BackgroundChoice) => {
    setUploadError(undefined);
    onChange(background);
  };

  const changeSolidColor = (color: string) =>
    applyBackground({ color, kind: "solid" });
  const changeGradientStops = (
    stops: Partial<Pick<CustomGradient, "from" | "to">>
  ) => applyBackground({ ...gradient, ...stops });
  const changeGradientFrom = (from: string) => changeGradientStops({ from });
  const changeGradientTo = (to: string) => changeGradientStops({ to });

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // 允许连续选择同一文件
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      setUploadError("请选择图片文件");
      return;
    }
    setUploadError(undefined);
    setIsUploading(true);
    try {
      const processed = await processBackgroundImageFile(file);
      // 换图按新图片重新开始：磨砂回到无，避免旧档位套到新图上
      const result = onChange({ frost: "none", kind: "image", ...processed });
      if (!result.ok) {
        setUploadError(quotaErrorMessage);
      }
    } catch {
      setUploadError("图片过大或无法读取，请换一张试试");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <fieldset
      aria-labelledby={labelledBy}
      className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
    >
      <div className="grid grid-cols-4 gap-2">
        <BackgroundSwatch
          active={isThemeBackground}
          label="主题背景"
          onSelect={onResetToTheme}
          preview={
            themeFrost ? (
              <>
                <span style={themeFrost.blurLayer} />
                <span style={themeFrost.veil} />
              </>
            ) : (
              <span className="block size-full" style={themePreviewStyle} />
            )
          }
        />
        <BackgroundSwatch
          active={value.kind === "solid"}
          label="纯色"
          onSelect={() => applyBackground({ color: solidColor, kind: "solid" })}
          preview={
            <span
              className="block size-full"
              style={{ backgroundColor: solidColor }}
            />
          }
        />
        <BackgroundSwatch
          active={value.kind === "custom-gradient"}
          label="渐变"
          onSelect={() => applyBackground({ ...gradient })}
          preview={
            <span
              className="block size-full"
              style={{
                backgroundImage: formatGradientBackground(
                  gradient.from,
                  gradient.to,
                  gradient.direction
                ),
              }}
            />
          }
        />
        <BackgroundSwatch
          active={value.kind === "image"}
          label="图片"
          onSelect={openFileDialog}
          preview={
            value.kind === "image" ? (
              <span
                className="block size-full"
                style={{
                  backgroundImage: `url("${value.dataUrl}")`,
                  backgroundPosition: "center",
                  backgroundSize: "cover",
                }}
              />
            ) : (
              <span className="ds-well text-ink-2 flex size-full items-center justify-center">
                <HugeiconsIcon className="size-4" icon={Image02Icon} />
              </span>
            )
          }
        />
      </div>

      {value.kind === "solid" && (
        <div className="ds-input flex h-11 items-center justify-between gap-3 px-3 md:h-[34px]">
          <span className="text-ink-2 text-[12px] font-semibold">颜色</span>
          <ColorPopover
            label="纯色背景颜色"
            onChange={changeSolidColor}
            presets={backgroundColorPresets}
            value={solidColor}
          />
        </div>
      )}

      {value.kind === "custom-gradient" && (
        <div className="flex flex-col items-start gap-2">
          <GradientPresetRow
            direction={gradient.direction}
            onSelect={changeGradientStops}
            value={gradient}
          />
          <GradientStopRow
            direction={gradient.direction}
            from={gradient.from}
            onChangeFrom={changeGradientFrom}
            onChangeTo={changeGradientTo}
            to={gradient.to}
          />
          <span className="sr-only" id={gradientDirectionLabelId}>
            渐变方向
          </span>
          <SegmentedControl
            labelledBy={gradientDirectionLabelId}
            onChange={(direction) =>
              applyBackground({
                ...gradient,
                direction: direction as GradientDirection,
              })
            }
            options={gradientDirectionOptions}
            value={gradient.direction}
          />
        </div>
      )}

      {value.kind === "image" && (
        <div className="flex flex-col gap-1.5">
          <Button
            className="min-h-11 w-full md:min-h-9"
            disabled={isUploading}
            onClick={openFileDialog}
            type="button"
            variant="raised"
          >
            {isUploading ? "处理中…" : "更换图片"}
          </Button>
          <p className="text-ink-3 text-[12px]">图片仅保存在本地浏览器</p>
        </div>
      )}

      {uploadError ? (
        <p className="text-destructive text-[12px]" role="alert">
          {uploadError}
        </p>
      ) : null}

      <input
        accept="image/*"
        aria-hidden="true"
        className="hidden"
        onChange={handleFile}
        ref={fileInputRef}
        tabIndex={-1}
        type="file"
      />
    </fieldset>
  );
};
