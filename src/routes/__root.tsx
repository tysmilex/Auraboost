import { createFileRoute } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { CurrencyProvider } from "@/components/CurrencyProvider";
import { hasOAuthResponse } from "@/lib/oauth-callback";
import { useTheme } from "@/lib/theme";

import appCss from "../styles.css?url";

const FONT_CSS =
  "https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,300..800&display=swap";

// Runs before the page paints so a saved dark preference does not flash white.
const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("ef-theme")==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";}}catch(e){}})();`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-semibold text-primary">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-charcoal">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link to="/" className="btn-primary">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-charcoal">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-primary"
          >
            Try again
          </button>
          <a href="/" className="btn-secondary">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "AuraBoost | Social Media Marketing Panel (SMM)" },
      {
        name: "description",
        content:
          "AuraBoost is a social media marketing (SMM) panel to buy Instagram followers, likes and views, TikTok followers and likes, YouTube views and other social media engagement services.",
      },
      { name: "author", content: "AuraBoost" },
      { name: "business-profile-verification", content: "GNR6P8rH4zb3tPQ1rBJ_OpTPgFgsZ04i6Amb0zzdxVE" },
      { name: "theme-color", content: "#B84800" },
      { property: "og:site_name", content: "AuraBoost" },
      { property: "og:title", content: "AuraBoost | Social Media Marketing Panel (SMM)" },
      {
        property: "og:description",
        content:
          "Followers, likes, views and engagement for the platforms you use, ordered and tracked from one dashboard.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://auraboost.online/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: FONT_CSS },
      { rel: "icon", href: "/favicon.ico?v=3", sizes: "any" },
      { rel: "icon", href: "/favicon.svg?v=3", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon-48x48.png?v=3", type: "image/png", sizes: "48x48" },
      { rel: "icon", href: "/favicon-32x32.png?v=3", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-16x16.png?v=3", type: "image/png", sizes: "16x16" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=3", sizes: "180x180" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    scripts: [{ children: THEME_INIT_SCRIPT }],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function ThemeSync() {
  useTheme();
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    // If an OAuth callback falls back to another page (for example the home
    // page), hand it to /auth so the session is saved and the visitor still
    // reaches their dashboard.
    const url = new URL(window.location.href);
    if (url.pathname === "/auth" || !hasOAuthResponse(url.href)) return;
    window.location.replace(`/auth${url.search}${url.hash}`);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <CurrencyProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </CurrencyProvider>
      <Toaster />
    </QueryClientProvider>
  );
}
