import { HomeGuideDialog } from "@/components/home-guide-dialog";
import { HOME_INTRO_TITLE_ID, HomeIntro } from "@/components/home-intro";
import { JsonLd } from "@/components/json-ld";
import { Layout } from "@/features/layouts";
import { webAppStructuredData, webSiteStructuredData } from "@/lib/seo-config";

const MarkdownToImageApp = () => (
  <>
    <JsonLd data={webSiteStructuredData} />
    <JsonLd data={webAppStructuredData} />
    <h1 className="sr-only">
      小红书图片生成器：文字转图片，在线生成小红书图文
    </h1>
    <div className="h-full max-h-full pb-3">
      <Layout />
    </div>
    <HomeGuideDialog labelledBy={HOME_INTRO_TITLE_ID}>
      <HomeIntro />
    </HomeGuideDialog>
  </>
);

export default MarkdownToImageApp;
