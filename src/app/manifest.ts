import type { MetadataRoute } from "next";

// Permite "Añadir a pantalla de inicio" y abrirla como una app (sin barra del navegador).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pádel del grupo",
    short_name: "Pádel",
    description: "Quedadas, parejas y ranking del grupo de pádel",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f2",
    theme_color: "#2e7d32",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
