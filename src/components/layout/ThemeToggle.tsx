"use client";

import { useEffect, useState } from "react";
import { FiMoon, FiSun } from "react-icons/fi";

const THEME_KEY = "theme";

function getStoredTheme(): string | null {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
}

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = getStoredTheme();
    if (stored === "dark") {
      setIsDark(true);
      applyTheme(true);
    } else if (stored === "light") {
      setIsDark(false);
      applyTheme(false);
    } else {
      // 没有本地偏好时，沿用 layout 根据站点默认主题/系统偏好写入的 class，
      // 避免客户端挂载后把站点默认主题覆盖回系统主题
      const currentDark = document.documentElement.classList.contains("dark");
      setIsDark(currentDark);
      applyTheme(currentDark);
      try {
        localStorage.setItem(THEME_KEY, currentDark ? "dark" : "light");
      } catch {}
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    applyTheme(isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch {}
  }, [isDark, mounted]);

  const toggle = () => setIsDark((prev) => !prev);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggle}
      aria-label={isDark ? "切换到浅色模式" : "切换到深色模式"}
      title={isDark ? "切换到浅色模式" : "切换到深色模式"}
      className="theme-toggle"
    >
      <span className="theme-toggle-icon" aria-hidden>
        {isDark ? <FiMoon /> : <FiSun />}
      </span>
    </button>
  );
}
