import '@fontsource-variable/space-grotesk';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import { OrbitalJourney } from '../../components/orbital-journey';
import '../journey.css';
import { downloadInfo } from '../../lib/download';

export const metadata = {
  title: 'Orla Browser — Cinematic landing archive',
  robots: { index: false, follow: true },
};

export default function Home() {
  const { href, direct } = downloadInfo();
  return <OrbitalJourney preview={href} downloadable={direct}/>;
}
