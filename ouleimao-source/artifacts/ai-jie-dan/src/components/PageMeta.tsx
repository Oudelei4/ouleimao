import { Helmet } from "react-helmet-async";

const SITE_NAME = "欧雷猫";
const SITE_URL = "https://ouleimao.top";
const DEFAULT_IMAGE = `${SITE_URL}/opengraph.jpg`;
const DEFAULT_DESCRIPTION = "AI供需撮合平台 — 发需求、找会AI的创作者、安全交易";

interface PageMetaProps {
  title?: string;
  description?: string;
  image?: string;
  /** Canonical path, e.g. "/tasks" or "/tasks/123". Defaults to current pathname. */
  canonicalPath?: string;
  /** Set to true for non-indexable pages (search/filter variants). Adds noindex. */
  noindex?: boolean;
}

/**
 * Per-route head metadata: title, description, Open Graph, Twitter card, and canonical.
 * Wrap the app in <HelmetProvider> (in main.tsx) for this to work.
 */
export function PageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  image = DEFAULT_IMAGE,
  canonicalPath,
  noindex = false,
}: PageMetaProps) {
  const fullTitle = title ? `${title} · ${SITE_NAME}` : `${SITE_NAME} · 有想法，找会 AI 的人帮你做`;
  const resolvedPath = canonicalPath ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  const canonicalUrl = `${SITE_URL}${resolvedPath}`;
  const absImage = image.startsWith("http") ? image : `${SITE_URL}${image}`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noindex && <meta name="robots" content="noindex,follow" />}

      <link rel="canonical" href={canonicalUrl} />

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content="zh_CN" />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={absImage} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={absImage} />
    </Helmet>
  );
}
