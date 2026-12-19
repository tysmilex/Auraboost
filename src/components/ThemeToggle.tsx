import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

/** Compact icon button for the header. Visible on every screen size. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={theme === "dark"}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:bg-secondary sm:h-10 sm:w-10 ${className}`}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

/**
 * Full Light/Dark selector for mobile menus and settings. It uses the same
 * stored preference and document class as the header button.
 */
export function ThemeSelector({
  className = "",
  tone = "default",
}: {
  className?: string;
  tone?: "default" | "sidebar";
}) {
  const { theme, setTheme } = useTheme();
  const sidebar = tone === "sidebar";
  const option = (value: "light" | "dark") =>
    `inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
      theme === value
        ? sidebar
          ? "bg-white text-[#111111] shadow-sm"
          : "bg-card text-foreground shadow-sm"
        : sidebar
          ? "text-white/65 hover:text-white"
          : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div
      role="group"
      aria-label="Appearance"
      className={`grid grid-cols-2 gap-1 rounded-xl border p-1 ${
        sidebar ? "border-white/10 bg-black/20" : "border-border bg-secondary"
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-pressed={theme === "light"}
        className={option("light")}
      >
        <Sun className="h-3.5 w-3.5" /> Light
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-pressed={theme === "dark"}
        className={option("dark")}
      >
        <Moon className="h-3.5 w-3.5" /> Dark
      </button>
    </div>
  );
}
