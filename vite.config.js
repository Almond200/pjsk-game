import { defineConfig } from "vite";

export default defineConfig(({ mode }) =>
  mode === "pages"
    ? {
        build: {
          outDir: "web",
          lib: {
            entry: "src/main.js",
            formats: ["iife"],
            name: "Library",
            fileName: () => "app.js",
            cssFileName: "app",
          },
        },
      }
    : {
        plugins: [
          {
            name: "use-source-entry",
            transformIndexHtml: {
              order: "pre",
              handler(html) {
                return html
                  .replace('<link rel="stylesheet" href="./web/app.css" />', "")
                  .replace(
                    '<script src="./web/app.js">',
                    '<script type="module" src="/src/main.js">',
                  );
              },
            },
          },
        ],
      },
);
