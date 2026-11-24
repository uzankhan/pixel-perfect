import { createFileRoute } from "@tanstack/react-router";
import Game from '@/game/Game';

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [
    { title: 'Spider-Man | City in Motion — Web-Swinging Game' },
    { name: 'description', content: 'A playable superhero adventure above Manhattan. Build real web-swinging momentum, race through rooftop rings, and keep the city safe.' },
    { property: 'og:title', content: 'Spider-Man | City in Motion — Web-Swinging Game' },
    { property: 'og:description', content: 'Swing into golden-hour Manhattan in this cinematic 3D superhero playground.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Game,
});
