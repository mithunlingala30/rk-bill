import { useId } from 'react';

/** A drop forms, falls, and ripples across a pool of oil. Pure SVG + CSS, loops forever. */
export default function OilDrop() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="oildrop" viewBox="0 0 200 330" role="presentation" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe595" /><stop offset=".5" stopColor="#e5a61c" /><stop offset="1" stopColor="#9c5f05" />
        </linearGradient>
        <radialGradient id={`p${id}`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#f2bf4a" stopOpacity=".95" /><stop offset="1" stopColor="#b8780a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="286" rx="86" ry="13" fill={`url(#p${id})`} className="pool" />
      <ellipse cx="100" cy="286" rx="22" ry="4.5" className="ripple r1" />
      <ellipse cx="100" cy="286" rx="22" ry="4.5" className="ripple r2" />
      <ellipse cx="100" cy="286" rx="22" ry="4.5" className="ripple r3" />
      <g className="drop">
        <path d="M100 6 C100 6 62 58 62 92 a38 38 0 0 0 76 0 C138 58 100 6 100 6Z" fill={`url(#g${id})`} />
        <ellipse cx="85" cy="94" rx="6.5" ry="15" fill="#fff" opacity=".5" transform="rotate(18 85 94)" />
      </g>
    </svg>
  );
}
