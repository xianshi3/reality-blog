import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reality Blog",
    short_name: "Reality",
    description: "Reality 的个人技术博客：探索技术与世界的边界",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0c0f",
    theme_color: "#4d637b",
    lang: "zh-CN",
    icons: [
      {
        src: "/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
