"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent, CSSProperties } from "react";
import { useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import type { StyleConfiguration } from "@/lib/style-system/style-system";
import { styleSystem } from "@/lib/style-system/style-system";
import { cn } from "@/lib/utils";
import { usePreviewNavigationStore } from "@/store/preview-navigation";
import { useContentThemeStore, useWatermarkStore } from "@/store/theme";
import { AccentColorRow } from "./accent-color-row";
import { BackgroundPicker } from "./background-picker";
import { ConfigurationField } from "./configuration-field";
import { ConfigurationSegmentRow } from "./configuration-segment-row";
import { CoverLayoutPicker } from "./cover-layout-picker";
import { CustomThemeActions } from "./custom-theme-actions";
import { FrostRow } from "./frost-row";
import { ImageSettingsGroup } from "./image-settings-group";
import { ResetThemeButton } from "./reset-theme-button";
import { SettingsGroup } from "./settings-group";
import { SettingsSection } from "./settings-section";
import { ThemeGrid } from "./theme-grid";
import { UndoThemeButton } from "./undo-theme-button";

const optionValues = styleSystem.configurationOptions();
type BackgroundChoice = StyleConfiguration["background"];
const aspectRatioLabels: Record<StyleConfiguration["aspectRatio"], string> = {
  "1:1": "1:1",
  "3:4": "3:4",
  "9:16": "9:16",
};
const cardFrameLabels: Record<StyleConfiguration["cardFrame"], string> = {
  none: "无",
  white: "白边",
};
const bodyHeadingAlignmentLabels: Record<
  StyleConfiguration["bodyHeadingAlignment"],
  string
> = { center: "居中", left: "左对齐" };
const densityLabels: Record<StyleConfiguration["density"], string> = {
  compact: "紧凑",
  normal: "正常",
  relaxed: "较松",
  snug: "较紧",
  spacious: "宽松",
};
const fontLabels: Record<string, string> = {
  kai: "楷体",
  mono: "等宽",
  sans: "无衬线",
  serif: "衬线",
};

const aspectRatioOptions = optionValues.aspectRatio.map((value) => ({
  label: aspectRatioLabels[value],
  value,
}));
const bodyHeadingAlignmentOptions = optionValues.bodyHeadingAlignment.map(
  (value) => ({ label: bodyHeadingAlignmentLabels[value], value })
);
const cardFrameOptions = optionValues.cardFrame.map((value) => ({
  label: cardFrameLabels[value],
  value,
}));
const densityOptions = optionValues.density.map((value) => ({
  label: densityLabels[value],
  value,
}));
const fontOptions = optionValues.fontId.map((value) => ({
  label: fontLabels[value] ?? value,
  value,
}));

const fieldLabelIds = {
  accentColor: "accent-color-label",
  aspectRatio: "aspect-ratio-label",
  background: "background-field-label",
  bodyHeadingAlignment: "body-heading-alignment-label",
  cardFrame: "card-frame-label",
  coverLayout: "cover-layout-label",
  density: "density-label",
  font: "font-label",
  frost: "frost-label",
} as const;

const sectionHeadingIds = {
  accent: "accent-section-heading",
  background: "background-section-heading",
  bodyHeading: "body-heading-section-heading",
  card: "card-section-heading",
  cardMark: "card-mark-section-heading",
  cover: "cover-section-heading",
  theme: "theme-section-heading",
  typography: "typography-section-heading",
} as const;

export const ConfiguratorContent = () => {
  const {
    clearStorageError,
    currentThemeId,
    customThemes,
    overrides,
    previousSelection,
    selectPresetTheme,
    storageError,
    undoThemeSelection,
    updateConfiguration,
    resetConfiguration,
    resetConfigurationField,
  } = useContentThemeStore();
  const isExporting = usePreviewNavigationStore((s) => s.isExporting);
  const { signature, showPageNumber, setSignature, setShowPageNumber } =
    useWatermarkStore();

  const resetBackground = useCallback(
    () => resetConfigurationField("background"),
    [resetConfigurationField]
  );
  const resetDensity = useCallback(
    () => resetConfigurationField("density"),
    [resetConfigurationField]
  );
  const resetHeading = useCallback(
    () => resetConfigurationField("bodyHeadingAlignment"),
    [resetConfigurationField]
  );
  const resetCover = useCallback(
    () => resetConfigurationField("coverLayout"),
    [resetConfigurationField]
  );
  const changeBackground = useCallback(
    (background: BackgroundChoice) => updateConfiguration({ background }),
    [updateConfiguration]
  );
  const changeDensity = useCallback(
    (density: string) =>
      updateConfiguration({
        density: density as StyleConfiguration["density"],
      }),
    [updateConfiguration]
  );
  const changeHeading = useCallback(
    (alignment: string) =>
      updateConfiguration({
        bodyHeadingAlignment:
          alignment as StyleConfiguration["bodyHeadingAlignment"],
      }),
    [updateConfiguration]
  );
  const changeCover = useCallback(
    (coverLayout: StyleConfiguration["coverLayout"]) =>
      updateConfiguration({ coverLayout }),
    [updateConfiguration]
  );
  const changeSignature = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setSignature(event.target.value),
    [setSignature]
  );

  const { configuration, isModified, overridden, theme } = styleSystem.read({
    currentThemeId,
    customThemes,
    overrides,
  });
  const themeStyles = styleSystem.resolve(
    { currentThemeId, customThemes, overrides: {} },
    { page: "body" }
  ).styles;
  const themePreviewStyle: CSSProperties = {
    backgroundColor: themeStyles.container.backgroundColor,
    backgroundImage: themeStyles.container.backgroundImage,
    backgroundPosition: themeStyles.container.backgroundPosition,
    backgroundSize: themeStyles.container.backgroundSize,
  };

  return (
    <div
      aria-disabled={isExporting || undefined}
      className={cn(
        "flex flex-col gap-3.5",
        isExporting && "pointer-events-none opacity-60"
      )}
      inert={isExporting}
    >
      {storageError ? (
        <div
          className="text-destructive border-destructive/20 bg-destructive/5 flex items-start gap-2 rounded-[10px] border px-2.5 py-2 text-[12px]"
          role="alert"
        >
          <span className="min-w-0 flex-1">{storageError}</span>
          <button
            aria-label="关闭存储提示"
            className="focus-visible:outline-focus hover:bg-destructive/10 -my-2.5 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 md:-my-1 md:-mr-1 md:size-6"
            onClick={clearStorageError}
            type="button"
          >
            <HugeiconsIcon className="size-3.5" icon={Cancel01Icon} />
          </button>
        </div>
      ) : null}
      <SettingsSection
        action={
          <div className="flex items-center gap-1">
            {previousSelection ? (
              <UndoThemeButton onUndo={undoThemeSelection} />
            ) : null}
            <ResetThemeButton
              disabled={!isModified}
              onReset={resetConfiguration}
              themeName={theme.name}
            />
          </div>
        }
        headingId={sectionHeadingIds.theme}
        title="主题"
      >
        <ThemeGrid
          currentThemeId={currentThemeId}
          customThemes={customThemes}
          isModified={isModified}
          labelledBy={sectionHeadingIds.theme}
          onSelect={selectPresetTheme}
        />
      </SettingsSection>

      <SettingsGroup headingId={sectionHeadingIds.background} title="背景">
        <ConfigurationField
          isModified={overridden.background}
          label="背景"
          labelId={fieldLabelIds.background}
          onReset={resetBackground}
        >
          <BackgroundPicker
            isThemeBackground={!overridden.background}
            labelledBy={fieldLabelIds.background}
            onChange={changeBackground}
            onResetToTheme={resetBackground}
            themeFrost={themeStyles.frost}
            themePreviewStyle={themePreviewStyle}
            value={configuration.background}
          />
        </ConfigurationField>

        {configuration.background.kind === "image" && (
          <FrostRow label="磨砂" labelId={fieldLabelIds.frost} />
        )}
      </SettingsGroup>

      <SettingsGroup headingId={sectionHeadingIds.card} title="卡片">
        <ConfigurationSegmentRow
          field="aspectRatio"
          label="比例"
          labelId={fieldLabelIds.aspectRatio}
          options={aspectRatioOptions}
        />
        <ConfigurationSegmentRow
          field="cardFrame"
          label="边框"
          labelId={fieldLabelIds.cardFrame}
          options={cardFrameOptions}
        />
      </SettingsGroup>

      <SettingsGroup headingId={sectionHeadingIds.typography} title="排版">
        <ConfigurationField
          isModified={overridden.density}
          label="密度"
          labelId={fieldLabelIds.density}
          onReset={resetDensity}
        >
          <SegmentedControl
            labelledBy={fieldLabelIds.density}
            onChange={changeDensity}
            options={densityOptions}
            value={configuration.density}
          />
        </ConfigurationField>

        <ConfigurationSegmentRow
          field="fontId"
          label="字体"
          labelId={fieldLabelIds.font}
          options={fontOptions}
        />
      </SettingsGroup>

      <SettingsGroup headingId={sectionHeadingIds.bodyHeading} title="正文标题">
        <ConfigurationField
          isModified={overridden.bodyHeadingAlignment}
          label="标题对齐"
          labelId={fieldLabelIds.bodyHeadingAlignment}
          onReset={resetHeading}
        >
          <SegmentedControl
            labelledBy={fieldLabelIds.bodyHeadingAlignment}
            onChange={changeHeading}
            options={bodyHeadingAlignmentOptions}
            value={configuration.bodyHeadingAlignment}
          />
        </ConfigurationField>
      </SettingsGroup>

      <SettingsGroup headingId={sectionHeadingIds.cover} title="封面">
        <ConfigurationField
          isModified={overridden.coverLayout}
          label="封面版式"
          labelId={fieldLabelIds.coverLayout}
          onReset={resetCover}
        >
          <CoverLayoutPicker
            labelledBy={fieldLabelIds.coverLayout}
            onChange={changeCover}
            value={configuration.coverLayout}
          />
        </ConfigurationField>
      </SettingsGroup>

      <SettingsGroup headingId={sectionHeadingIds.accent} title="颜色">
        <AccentColorRow label="强调色" labelId={fieldLabelIds.accentColor} />
      </SettingsGroup>

      <SettingsGroup headingId={sectionHeadingIds.cardMark} title="卡片标记">
        <Label className="sr-only" htmlFor="card-signature">
          署名
        </Label>
        <Input
          id="card-signature"
          onChange={changeSignature}
          placeholder="署名，如 @你的小红书名"
          value={signature}
        />
        <Switch
          checked={showPageNumber}
          label="正文页码"
          onCheckedChange={setShowPageNumber}
        />
      </SettingsGroup>

      <CustomThemeActions />
      <ImageSettingsGroup />
    </div>
  );
};
