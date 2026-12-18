import type { Metadata } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { siteUrl } from "@/config/site";
import { getProfile } from "@/lib/getProfile";
import { DEFAULT_PROFILE } from "@/types/profile";

// Supabase 数据库位于新加坡（AWS ap-southeast-1）。
// 让 Vercel 函数尽量与数据库同区域，避免美东 ↔ 新加坡跨洋查询。
export const preferredRegion = "sin1";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-title",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700"],
});

function parseKeywords(raw: string): string[] {
  return raw
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  const siteTitle = profile.site_title.trim() || DEFAULT_PROFILE.site_title;
  const description =
    profile.site_description.trim() || DEFAULT_PROFILE.site_description;
  const ogImage = profile.og_image || DEFAULT_PROFILE.og_image;
  const favicon = profile.site_favicon || DEFAULT_PROFILE.site_favicon;
  const twitterHandle = profile.twitter_handle.trim() || undefined;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: siteTitle,
      template: `%s | ${siteTitle}`,
    },
    description,
    applicationName: siteTitle,
    keywords: parseKeywords(profile.site_keywords),
    authors: [{ name: profile.name, url: profile.github_url }],
    creator: profile.name,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: favicon,
      apple: "/apple-icon.png",
    },
    openGraph: {
      type: "website",
      locale: "zh_CN",
      url: siteUrl,
      siteName: siteTitle,
      title: siteTitle,
      description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: siteTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: siteTitle,
      description,
      site: twitterHandle,
      creator: twitterHandle,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();

  // 站点默认主题只在访客没有保存过偏好时生效
  const defaultTheme =
    profile.theme_mode === "light" || profile.theme_mode === "dark"
      ? profile.theme_mode
      : "";

  // 统计脚本 ID 做白名单校验，避免把任意文本拼进 script src
  const gaId = /^G-[A-Z0-9]{4,20}$/i.test(profile.google_analytics_id.trim())
    ? profile.google_analytics_id.trim()
    : "";
  const baiduId = /^[a-f0-9]{32}$/i.test(profile.baidu_analytics_id.trim())
    ? profile.baidu_analytics_id.trim()
    : "";

  return (
    <html
      lang="zh"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  var siteDefault = ${JSON.stringify(defaultTheme)};
                  if (theme === 'dark' || theme === 'light') {
                    document.documentElement.classList.toggle('dark', theme === 'dark');
                  } else if (siteDefault === 'dark' || siteDefault === 'light') {
                    document.documentElement.classList.toggle('dark', siteDefault === 'dark');
                  } else {
                    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                    document.documentElement.classList.toggle('dark', prefersDark);
                    localStorage.setItem('theme', prefersDark ? 'dark' : 'light');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased">
        {children}

        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');`}
            </Script>
          </>
        )}

        {baiduId && (
          <Script
            id="baidu-analytics"
            src={`https://hm.baidu.com/hm.js?${baiduId}`}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
