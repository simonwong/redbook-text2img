/**
 * 5 个现代化重构主题的静态背景图（750×1000 WebP，放在 public/themes/）。
 * 相比内联 data URL，静态同源 WebP 不占首页 JS bundle 体积；
 * 导出前由 use-image-export 统一等待 CSS background-image 解码，保证预览与三倍 PNG 一致。
 */

/** 墨夜极光：曜石夜空 + 宽幅不对称丝绸极光天幕与上方微光柱，下部保持沉静高对比安全区（dark） */
export const NightAurora = "/themes/night-aurora.webp";

/** 蜜光暖阳：温润象牙奶油底 + 约 32° 斜射午后百叶窗光束与矿物石灰墙肌理（light） */
export const WarmSun = "/themes/warm-sun.webp";

/** 晨雾微光：冰川月白底 + 竖向长虹磨砂玻璃折射棱纹与斜向雾蓝光波（light） */
export const CoolMist = "/themes/cool-mist.webp";

/** 樱花奶霜：丝绒奶白底 + 不对称斜向欧根纱丝绸褶皱（珍珠高光脊与烟粉玫瑰柔影）（light） */
export const CherryCream = "/themes/cherry-cream.webp";

/** 阅读模式：日本和纸/莱妮横纹棉麻纸肌理 + 纤细纸浆纤维丝与左侧精装书脊柔和微影（light） */
export const ReadingPaper = "/themes/reading-paper.webp";
