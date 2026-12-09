import { orlaMarkPaths } from './orla-mark-shape';

export function OrlaGlass({ id, className }: { id: string; className?: string }) {
  return <svg className={className} viewBox="0 0 256 256" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id+'-glass'} x1="53" y1="17" x2="220" y2="232" gradientUnits="userSpaceOnUse">
        <stop stopColor="#fff" stopOpacity=".98"/><stop offset=".24" stopColor="#b9e6ec" stopOpacity=".72"/>
        <stop offset=".43" stopColor="#5c94a7" stopOpacity=".28"/><stop offset=".62" stopColor="#a2e8f1" stopOpacity=".69"/>
        <stop offset="1" stopColor="#5b899c" stopOpacity=".38"/>
      </linearGradient>
      <linearGradient id={id+'-rim'} x1="59" y1="25" x2="178" y2="215" gradientUnits="userSpaceOnUse">
        <stop stopColor="#f4ffff"/><stop offset=".43" stopColor="#b4eaf4" stopOpacity=".56"/>
        <stop offset=".72" stopColor="#4e8191" stopOpacity=".48"/><stop offset="1" stopColor="#e3fcff" stopOpacity=".97"/>
      </linearGradient>
    </defs>
    {orlaMarkPaths.map(d=><path key={d} d={d} fill={'url(#'+id+'-glass)'} stroke={'url(#'+id+'-rim)'} strokeWidth="2.4" strokeLinejoin="round"/>)}
  </svg>;
}
