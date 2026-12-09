import '@fontsource/barlow-condensed/latin-600.css';
import { OrbitalJourney } from '../components/orbital-journey';
import './journey.css';

const workflow='https://github.com/jhonatan-oliveiradev/orla-browser/actions/workflows/windows-installer.yml';

export default function Home() {
  return <OrbitalJourney preview={process.env.ORLA_DOWNLOAD_URL ?? workflow} downloadable={Boolean(process.env.ORLA_DOWNLOAD_URL)}/>;
}
