import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import { OrbitalJourney } from '../../components/orbital-journey';
import '../journey.css';

export const metadata = {
  title: 'Orla Browser — Cinematic landing archive',
  robots: { index: false, follow: true },
};

const workflow='https://github.com/jhonatan-oliveiradev/orla-browser/actions/workflows/windows-installer.yml';

export default function Home() {
  return <OrbitalJourney preview={process.env.ORLA_DOWNLOAD_URL ?? workflow} downloadable={Boolean(process.env.ORLA_DOWNLOAD_URL)}/>;
}
