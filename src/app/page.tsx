import HomePageContent from '@/components/home/HomePageContent';

// 公开页面使用 ISR：5 分钟后台自动更新，后台保存文章/资料时会立即按需刷新。
// 静态化后 HTML 可命中边缘缓存，不再每次访问都进入新加坡函数与 Supabase。
export const revalidate = 300;

export default function Home() {
  return <HomePageContent page={1} />;
}
