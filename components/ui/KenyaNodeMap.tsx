"use client";

import { type SVGProps } from "react";

interface KenyaNodeMapProps extends SVGProps<SVGSVGElement> {
  width?: number;
  height?: number;
}

export function KenyaNodeMap({ className = "", width = 600, height = 400, ...props }: KenyaNodeMapProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      width={width}
      height={height}
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Animated Kenya node network map showing data contributors lighting up and connecting"
      {...props}
    >
      <rect width={width} height={height} fill="#0D3C25" />
      <path d={`M${width * 0.08} ${height * 0.7}c${width * 0.1} -${height * 0.1} ${width * 0.2} -${height * 0.075} ${width * 0.3} -${height * 0.175} ${width * 0.067} -${height * 0.075} ${width * 0.083} -${height * 0.175} ${width * 0.183} -${height * 0.2125} ${width * 0.092} -${height * 0.0375} ${width * 0.142} ${height * 0.025} ${width * 0.233} -${height * 0.0125} ${width * 0.067} -${height * 0.025} ${width * 0.1} -${height * 0.125} ${width * 0.242} -${height * 0.1125}`} stroke="#62F8B3" strokeOpacity="0.3" strokeWidth={width * 0.0025} strokeDasharray="6 8" />
      <path d={`M${width * 0.067} ${height * 0.8}c${width * 0.092} -${height * 0.0875} ${width * 0.183} -${height * 0.125} ${width * 0.275} -${height * 0.2125} ${width * 0.058} -${height * 0.0625} ${width * 0.075} -${height * 0.15} ${width * 0.158} -${height * 0.1875} ${width * 0.092} -${height * 0.0375} ${width * 0.125} ${height * 0.0125} ${width * 0.208} -${height * 0.0075} ${width * 0.075} -${height * 0.02} ${width * 0.092} -${height * 0.0875} ${width * 0.225} -${height * 0.1}`} stroke="#62F8B3" strokeOpacity="0.2" strokeWidth={width * 0.0017} />
      <path d={`M${width * 0.2} ${height * 0.375}c${width * 0.058} ${height * 0.05} ${width * 0.108} ${height * 0.0375} ${width * 0.158} ${height * 0.0125} ${width * 0.05} -${height * 0.025} ${width * 0.092} -${height * 0.0375} ${width * 0.142} ${height * 0.0125} ${width * 0.058} ${height * 0.05} ${width * 0.1} ${height * 0.0625} ${width * 0.158} ${height * 0.025}`} stroke="#62F8B3" strokeOpacity="0.25" strokeWidth={width * 0.002} />
      <path d={`M${width * 0.467} ${height * 0.45}c${width * 0.047} -${height * 0.075} ${width * 0.13} -${height * 0.125} ${width * 0.183} -${height * 0.175} ${width * 0.042} -${height * 0.0375} ${width * 0.083} -${height * 0.075} ${width * 0.15} -${height * 0.075} ${width * 0.05} ${height * 0.0125} ${width * 0.075} ${height * 0.0625} ${width * 0.142} ${height * 0.025}`} stroke="#62F8B3" strokeOpacity="0.25" strokeWidth={width * 0.002} />
      <path d={`M${width * 0.467} ${height * 0.45} ${width * 0.487} ${height * 0.505} ${width * 0.465} ${height * 0.548} ${width * 0.487} ${height * 0.595} ${width * 0.473} ${height * 0.64} ${width * 0.498} ${height * 0.675} ${width * 0.492} ${height * 0.738} ${width * 0.515} ${height * 0.77}`} stroke="#1E7A55" strokeWidth={width * 0.005} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${width * 0.467} ${height * 0.45} ${width * 0.487} ${height * 0.505} ${width * 0.465} ${height * 0.548} ${width * 0.487} ${height * 0.595} ${width * 0.473} ${height * 0.64} ${width * 0.498} ${height * 0.675} ${width * 0.492} ${height * 0.738} ${width * 0.515} ${height * 0.77}`} stroke="#62F8B3" strokeWidth={width * 0.0017} strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      <circle cx={width * 0.458} cy={height * 0.438} r={width * 0.012} fill="#1E7A55" stroke="#F7F4EC" strokeWidth={width * 0.0033} />
      <circle cx={width * 0.5} cy={height * 0.7125} r={width * 0.012} fill="#1E7A55" stroke="#F7F4EC" strokeWidth={width * 0.0033} />
      <circle cx={width * 0.525} cy={height * 0.925} r={width * 0.012} fill="#1E7A55" stroke="#F7F4EC" strokeWidth={width * 0.0033} />
      <circle cx={width * 0.667} cy={height * 0.55} r={width * 0.0067} fill="#F7F4EC" stroke="#62F8B3" strokeWidth={width * 0.0025} />
      <circle cx={width * 0.3} cy={height * 0.575} r={width * 0.0067} fill="#F7F4EC" stroke="#62F8B3" strokeWidth={width * 0.0025} />
      <circle cx={width * 0.667} cy={height * 0.55} r={width * 0.0167} stroke="#62F8B3" strokeOpacity="0.4" />
      <circle cx={width * 0.3} cy={height * 0.575} r={width * 0.0167} stroke="#62F8B3" strokeOpacity="0.4" />
      <circle cx={width * 0.2} cy={height * 0.525} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.333} cy={height * 0.2} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.583} cy={height * 0.2} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.8} cy={height * 0.75} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.867} cy={height * 0.375} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.633} cy={height * 0.85} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.133} cy={height * 0.5} r={width * 0.0083} fill="#62F8B3" />
      <circle cx={width * 0.917} cy={height * 0.625} r={width * 0.0083} fill="#62F8B3" />
    </svg>
  );
}