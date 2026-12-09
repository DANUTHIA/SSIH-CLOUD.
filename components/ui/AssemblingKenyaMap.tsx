"use client";

import { type SVGProps } from "react";

interface AssemblingKenyaMapProps extends SVGProps<SVGSVGElement> {
  width?: number;
  height?: number;
}

export function AssemblingKenyaMap({ className = "", width = 400, height = 280, ...props }: AssemblingKenyaMapProps) {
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
      aria-label="Kenya map fragments assembling into complete map with nodes lighting up"
      {...props}
    >
      <rect width={width} height={height} fill="#F7F4EC" />
      <path d={`M${width * 0.2} ${height * 0.64}c${width * 0.0625} -${height * 0.054} ${width * 0.15} -${height * 0.036} ${width * 0.2375} -${height * 0.107} ${width * 0.075} -${height * 0.064} ${width * 0.1125} -${height * 0.16} ${width * 0.2125} -${height * 0.196} ${width * 0.1125} -${height * 0.043} ${width * 0.175} ${height * 0.054} ${width * 0.2875} -${height * 0.029} ${width * 0.1} -${height * 0.071} ${width * 0.1375} -${height * 0.196} ${width * 0.325} -${height * 0.179}`} stroke="#1E7A55" strokeOpacity="0.3" strokeWidth={width * 0.00375} strokeDasharray="6 8" />
      <path d={`M${width * 0.175} ${height * 0.714}c${width * 0.05} -${height * 0.043} ${width * 0.125} -${height * 0.089} ${width * 0.2} -${height * 0.161} ${width * 0.0625} -${height * 0.054} ${width * 0.0875} -${height * 0.143} ${width * 0.175} -${height * 0.179} ${width * 0.1} -${height * 0.043} ${width * 0.15} ${height * 0.018} ${width * 0.25} -${height * 0.011} ${width * 0.0875} -${height * 0.029} ${width * 0.1125} -${height * 0.125} ${width * 0.2875} -${height * 0.107}`} stroke="#1E7A55" strokeOpacity="0.2" strokeWidth={width * 0.0025} />
      <path d={`M${width * 0.45} ${height * 0.429} ${width * 0.4875} ${height * 0.482} ${width * 0.47} ${height * 0.554} ${width * 0.495} ${height * 0.607} ${width * 0.48} ${height * 0.661} ${width * 0.505} ${height * 0.696} ${width * 0.5} ${height * 0.75} ${width * 0.53} ${height * 0.786}`} stroke="#62F8B3" strokeWidth={width * 0.00625} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${width * 0.45} ${height * 0.429} ${width * 0.4875} ${height * 0.482} ${width * 0.47} ${height * 0.554} ${width * 0.495} ${height * 0.607} ${width * 0.48} ${height * 0.661} ${width * 0.505} ${height * 0.696} ${width * 0.5} ${height * 0.75} ${width * 0.53} ${height * 0.786}`} stroke="#62F8B3" strokeWidth={width * 0.002} strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      <circle cx={width * 0.4375} cy={height * 0.411} r={width * 0.0125} fill="#62F8B3" stroke="#F7F4EC" strokeWidth={width * 0.00375} />
      <circle cx={width * 0.5125} cy={height * 0.732} r={width * 0.0125} fill="#62F8B3" stroke="#F7F4EC" strokeWidth={width * 0.00375} />
      <circle cx={width * 0.545} cy={height * 0.964} r={width * 0.0125} fill="#62F8B3" stroke="#F7F4EC" strokeWidth={width * 0.00375} />
      <circle cx={width * 0.7} cy={height * 0.5} r={width * 0.0075} fill="#F7F4EC" stroke="#62F8B3" strokeWidth={width * 0.0025} />
      <circle cx={width * 0.35} cy={height * 0.571} r={width * 0.0075} fill="#F7F4EC" stroke="#62F8B3" strokeWidth={width * 0.0025} />
      <circle cx={width * 0.7} cy={height * 0.5} r={width * 0.02} stroke="#62F8B3" strokeOpacity="0.4" />
      <circle cx={width * 0.35} cy={height * 0.571} r={width * 0.02} stroke="#62F8B3" strokeOpacity="0.4" />
      <circle cx={width * 0.225} cy={height * 0.75} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.325} cy={height * 0.286} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.6} cy={height * 0.214} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.825} cy={height * 0.714} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.9} cy={height * 0.357} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.65} cy={height * 0.821} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.15} cy={height * 0.5} r={width * 0.01} fill="#62F8B3" />
      <circle cx={width * 0.95} cy={height * 0.607} r={width * 0.01} fill="#62F8B3" />
      <rect x={width * 0.15} y={height * 0.143} width={width * 0.7} height={height * 0.714} rx={width * 0.01} fill="none" stroke="#1E7A55" strokeWidth={width * 0.00375} strokeDasharray="8 4" />
      <path d={`M${width * 0.3} ${height * 0.357} ${width * 0.35} ${height * 0.393} ${width * 0.3875} ${height * 0.339}`} stroke="#62F8B3" strokeWidth={width * 0.005} strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d={`M${width * 0.55} ${height * 0.357} ${width * 0.6} ${height * 0.393} ${width * 0.6375} ${height * 0.339}`} stroke="#62F8B3" strokeWidth={width * 0.005} strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d={`M${width * 0.3} ${height * 0.643} ${width * 0.35} ${height * 0.679} ${width * 0.3875} ${height * 0.625}`} stroke="#62F8B3" strokeWidth={width * 0.005} strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d={`M${width * 0.55} ${height * 0.643} ${width * 0.6} ${height * 0.679} ${width * 0.6375} ${height * 0.625}`} stroke="#62F8B3" strokeWidth={width * 0.005} strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
    </svg>
  );
}