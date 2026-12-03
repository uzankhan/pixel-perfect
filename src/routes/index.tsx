import { createFileRoute } from "@tanstack/react-router";
import Game from '@/game/Game';

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [
    { title: 'Spider-Man | Karachi Patrol — Web-Swinging Game' },
    { name: 'description', content: 'A superhero web-swinging adventure with Google city streaming at Clifton, Karachi, rooftop challenges, gravity-based traversal and a separate training world.' },
    { property: 'og:title', content: 'Spider-Man | Karachi Patrol — Web-Swinging Game' },
    { property: 'og:description', content: 'Patrol Clifton with web-swinging, rooftop races and street combat. Real city rendering depends on Google 3D coverage.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Game,
});
