"use client";

/**
 * Kenya Map Animation Component
 * Used in sign-up flow to show Kenya map assembling step by step
 * Respects reduced-motion preference
 */

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './motion';
import { MapPin, Sparkles, CheckCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface MapNode {
  id: string;
  name: string;
  x: number;
  y: number;
  connections: string[];
  delay: number;
}

interface MapFragment {
  id: string;
  x: number;
  y: number;
  rotation: number;
  delay: number;
}

const KENYA_NODES = [
  { id: 'nairobi', name: 'Nairobi', x: 50, y: 35, connections: ['mombasa', 'kisumu', 'nakuru'], delay: 0.1 },
  { id: 'mombasa', name: 'Mombasa', x: 75, y: 75, connections: ['nairobi'], delay: 0.3 },
  { id: 'kisumu', name: 'Kisumu', x: 20, y: 40, connections: ['nairobi'], delay: 0.5 },
  { id: 'nakuru', name: 'Nakuru', x: 40, y: 25, connections: ['nairobi'], delay: 0.7 },
  { id: 'eldoret', name: 'Eldoret', x: 30, y: 15, connections: ['nakuru'], delay: 0.9 },
  { id: 'garissa', name: 'Garissa', x: 70, y: 25, connections: ['nairobi'], delay: 1.1 },
  { id: 'malindi', name: 'Malindi', x: 80, y: 50, connections: ['mombasa'], delay: 1.3 },
];

const KENYA_FRAGMENTS = [
  { id: 'coast', x: 80, y: 65, rotation: -5, delay: 0.2 },
  { id: 'central', x: 45, y: 30, rotation: 3, delay: 0.4 },
  { id: 'western', x: 20, y: 35, rotation: -2, delay: 0.6 },
  { id: 'rift', x: 40, y: 20, rotation: 2, delay: 0.8 },
  { id: 'northern', x: 50, y: 10, rotation: -3, delay: 1.0 },
  { id: 'eastern', x: 65, y: 35, rotation: 4, delay: 1.2 },
];

interface KenyaMapAnimationProps {
  /** Current step in the sign-up flow (0-4) */
  step: number;
  /** Total number of steps */
  totalSteps: number;
  /** Callback when animation for current step completes */
  onStepComplete?: (step: number) => void;
  /** Size of the map container */
  size?: number;
  /** Show step labels */
  showLabels?: boolean;
  /** Custom className */
  className?: string;
}

export function KenyaMapAnimation({
  step,
  totalSteps = 4,
  onStepComplete,
  size = 280,
  showLabels = true,
  className = '',
}: KenyaMapAnimationProps) {
  const { t } = useTranslation();
  const prefersReduced = useReducedMotion();
  const [currentStep, setCurrentStep] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const mapRef = useRef<SVGSVGElement>(null);
  const stepCompletedRef = useRef<Set<number>>(new Set());

  // Sync with parent step prop
  useEffect(() => {
    setCurrentStep(step);
  }, [step]);

  // Trigger step completion callback
  useEffect(() => {
    if (currentStep > 0 && !stepCompletedRef.current.has(currentStep)) {
      stepCompletedRef.current.add(currentStep);
      onStepComplete?.(currentStep);
    }
  }, [currentStep, onStepComplete]);

  // Auto-advance animation for demo purposes
  useEffect(() => {
    if (isAnimating && currentStep < totalSteps) {
      const timer = setTimeout(() => {
        setIsAnimating(false);
        setCurrentStep(prev => Math.min(prev + 1, totalSteps));
      }, prefersReduced ? 100 : 1500);
      
      return () => clearTimeout(timer);
    }
  }, [currentStep, isAnimating, totalSteps, prefersReduced]);

  // Kenya map SVG paths (simplified)
  const kenyaPath = "M80,65 Q75,55 70,65 Q65,75 70,85 Q75,95 80,85 Q85,75 80,65 Z"; // Coast
  const centralPath = "M45,30 Q40,25 35,30 Q30,35 35,40 Q40,45 45,40 Q50,35 45,30 Z";
  const westernPath = "M20,35 Q15,30 18,25 Q22,20 25,25 Q28,30 25,35 Q22,40 18,45 Q15,40 20,35 Z";
  const riftPath = "M40,20 Q35,15 30,20 Q25,25 30,30 Q35,35 40,30 Q45,25 40,20 Z";
  const northernPath = "M50,10 Q45,5 40,10 Q35,15 40,20 Q45,25 50,20 Q55,15 50,10 Z";
  const easternPath = "M65,35 Q70,30 75,35 Q80,40 75,45 Q70,50 65,45 Q60,40 65,35 Z";

  if (prefersReduced) {
    // Static version for reduced motion
    return (
      <div className={`relative ${className}`} style={{ width: size, height: size }}>
        <svg
          ref={mapRef}
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid meet"
          style={{ width: '100%', height: '100%' }}
          aria-label="Kenya map showing connected nodes" role="img"
        >
          {/* Fragments */}
          {KENYA_FRAGMENTS.map(fragment => (
            <g key={fragment.id}>
              <path d={kenyaPath} fill="rgba(2, 132, 199, 0.15)" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5,5" />
              <path d={centralPath} fill="rgba(2, 132, 199, 0.15)" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5,5" />
              <path d={westernPath} fill="rgba(2, 132, 199, 0.15)" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5,5" />
              <path d={riftPath} fill="rgba(2, 132, 199, 0.15)" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5,5" />
              <path d={northernPath} fill="rgba(2, 132, 199, 0.15)" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5,5" />
              <path d={easternPath} fill="rgba(2, 132, 199, 0.15)" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5,5" />
            </g>
          ))}

          {/* Connections */}
          {KENYA_NODES.flatMap(node => 
            node.connections.map(targetId => {
              const target = KENYA_NODES.find(n => n.id === targetId);
              if (!target) return null;
              return (
                <line
                  key={`${node.id}-${targetId}`}
                  x1={`${node.x}%`}
                  y1={`${node.y}%`}
                  x2={`${target.x}%`}
                  y2={`${target.y}%`}
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                  strokeDasharray="5,5"
                  opacity="0.6"
                />
              );
            })
          )}

          {/* Nodes */}
          {KENYA_NODES.map(node => (
            <g key={node.id}>
              <circle
                cx={`${node.x}%`}
                cy={`${node.y}%`}
                r="3"
                fill="#64748b"
                stroke="#ffffff"
                strokeWidth="2"
              />
              {showLabels && (
                <text
                  x={`${node.x}%`}
                  y={`${node.y - 5}%`}
                  textAnchor="middle"
                  fontSize="6"
                  fill="#64748b"
                  fontWeight="500"
                >
                  {node.name}
                </text>
              )}
            </g>
          ))}

          {/* Center highlight */}
          <circle
            cx="50%"
            cy="35%"
            r="8"
            fill="none"
            stroke="#006194"
            strokeWidth="2"
            strokeDasharray="8,8"
            opacity="0.5"
          />

          {/* Center label */}
          {showLabels && (
            <text
              x="50%"
              y="35%"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="8"
              fill="#006194"
              fontWeight="700"
            >
              KENYA
            </text>
          )}
        </svg>
        
        {showLabels && (
          <div className="absolute bottom-0 left-0 right-0 text-center pt-2">
            <p className="text-xs text-slate-500">{t('Kenya map - connected nodes')}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {/* Step 0: Empty map outline */}
        {currentStep === 0 && (
          <svg
            ref={mapRef}
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            style={{ width: '100%', height: '100%' }}
            aria-label="Kenya map outline - step 1" role="img"
          >
            <path d={kenyaPath} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8,8" />
            <path d={centralPath} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8,8" />
            <path d={westernPath} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8,8" />
            <path d={riftPath} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8,8" />
            <path d={northernPath} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8,8" />
            <path d={easternPath} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8,8" />
          </svg>
        )}
        
        {/* Step 1: Fragments assembling */}
        {currentStep === 1 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            style={{ width: '100%', height: '100%' }}
            aria-label={t('Kenya map fragments assembling - step 2')} role="img"
          >
            {KENYA_FRAGMENTS.map(fragment => (
              <g key={fragment.id} style={{
                fill: 'rgba(2, 132, 199, 0.15)',
                stroke: '#0284c7',
                strokeWidth: '1.5',
                strokeDasharray: '5,5',
                opacity: 1,
                transform: `translate(${fragment.x}%, ${fragment.y}%) rotate(${fragment.rotation}deg) scale(1)`,
                transition: `all ${prefersReduced ? '0ms' : '800ms'} cubic-bezier(0.175, 0.885, 0.32, 1.275)`,
                transformOrigin: 'center',
              }}>
                <path d={kenyaPath} />
                <path d={centralPath} />
                <path d={westernPath} />
                <path d={riftPath} />
                <path d={northernPath} />
                <path d={easternPath} />
              </g>
            ))}
          </svg>
        )}
        
        {/* Step 2: Nodes appearing with connections */}
        {currentStep === 2 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            style={{ width: '100%', height: '100%' }}
            aria-label="Kenya map nodes connecting - step 3" role="img"
          >
            {/* Connections */}
            <g>
              {KENYA_NODES.flatMap(node => 
                node.connections.map(targetId => {
                  const target = KENYA_NODES.find(n => n.id === targetId);
                  if (!target) return null;
                  return (
                    <line
                      key={`${node.id}-${targetId}`}
                      x1={`${node.x}%`}
                      y1={`${node.y}%`}
                      x2={`${target.x}%`}
                      y2={`${target.y}%`}
                      stroke="#0284c7"
                      strokeWidth={2}
                      strokeDasharray="5,5"
                      opacity="0.6"
                    />
                  );
                })
              )}
            </g>
            
            {/* Nodes */}
            <g>
              {KENYA_NODES.map((node, index) => (
                <g key={node.id}>
                  <circle
                    cx={`${node.x}%`}
                    cy={`${node.y}%`}
                    r="4"
                    fill="#006194"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                </g>
              ))}
            </g>
          </svg>
        )}
        
        {/* Step 3: Pulse animation on nodes */}
        {currentStep === 3 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            style={{ width: '100%', height: '100%' }}
            aria-label="Kenya map fully connected - step 4" role="img"
          >
            {/* Connections */}
            <g>
              {KENYA_NODES.flatMap(node => 
                node.connections.map(targetId => {
                  const target = KENYA_NODES.find(n => n.id === targetId);
                  if (!target) return null;
                  return (
                    <line
                      key={`${node.id}-${targetId}`}
                      x1={`${node.x}%`}
                      y1={`${node.y}%`}
                      x2={`${target.x}%`}
                      y2={`${target.y}%`}
                      stroke="#0284c7"
                      strokeWidth={2}
                      strokeDasharray="5,5"
                      opacity="0.6"
                    />
                  );
                })
              )}
            </g>
            
            {/* Pulsing nodes */}
            <g>
              {KENYA_NODES.map((node, index) => (
                <g key={node.id}>
                  <circle
                    cx={`${node.x}%`}
                    cy={`${node.y}%`}
                    r={4}
                    fill="#006194"
                    stroke="#ffffff"
                    strokeWidth={2}
                    style={{
                      animation: `nodePulse 1.5s ease-in-out ${index * 0.2}s infinite`,
                      transformOrigin: `${node.x}% ${node.y}%`,
                    }}
                  />
                </g>
              ))}
            </g>
            
            {/* Center pulse */}
            <circle
              cx="50%"
              cy="35%"
              r="12"
              fill="none"
              stroke="#006194"
              strokeWidth="2"
              strokeDasharray="8,8"
              opacity="0.3"
              style={{
                animation: 'centerPulse 2s ease-in-out infinite',
                transformOrigin: '50% 35%',
              }}
            />
            
            <text
              x="50%"
              y="35%"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="8"
              fill="#006194"
              fontWeight="700"
            >
              KENYA
            </text>
          </svg>
        )}
        
        {/* Step 4: Complete with celebration */}
        {currentStep === 4 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            style={{ width: '100%', height: '100%' }}
            aria-label="Kenya map complete - fully connected" role="img"
          >
            {/* Connections */}
            <g>
              {KENYA_NODES.flatMap(node => 
                node.connections.map(targetId => {
                  const target = KENYA_NODES.find(n => n.id === targetId);
                  if (!target) return null;
                  return (
                    <line
                      key={`${node.id}-${targetId}`}
                      x1={`${node.x}%`}
                      y1={`${node.y}%`}
                      x2={`${target.x}%`}
                      y2={`${target.y}%`}
                      stroke="#0284c7"
                      strokeWidth={2}
                      strokeDasharray="5,5"
                      opacity="0.6"
                    />
                  );
                })
              )}
            </g>
            
            {/* Nodes with checkmarks */}
            <g>
              {KENYA_NODES.map((node, index) => (
                <g key={node.id}>
                  <circle
                    cx={`${node.x}%`}
                    cy={`${node.y}%`}
                    r="4"
                    fill="#22c55e"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <circle
                    cx={`${node.x}%`}
                    cy={`${node.y}%`}
                    r="2"
                    fill="#ffffff"
                  />
                </g>
              ))}
            </g>
            
            {/* Center celebration */}
            <g>
              <circle
                cx="50%"
                cy="35%"
                r="16"
                fill="none"
                stroke="#22c55e"
                strokeWidth="2"
                strokeDasharray="8,8"
                opacity="0.5"
                style={{
                  animation: 'centerPulse 2s ease-in-out infinite',
                  transformOrigin: '50% 35%',
                }}
              />
              
              <circle
                cx="50%"
                cy="35%"
                r="10"
                fill="#22c55e"
                style={{
                  animation: 'centerScale 1s ease-in-out infinite',
                  transformOrigin: '50% 35%',
                }}
              />
            </g>
            
            <text
              x="50%"
              y="35%"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="8"
              fill="#22c55e"
              fontWeight="700"
            >
              ✓ KENYA
            </text>
          </svg>
        )}
      </div>
      
      {showLabels && !prefersReduced && (
        <div className="absolute bottom-0 left-0 right-0 text-center pt-2" style={{ opacity: 1 }}>
          <p className="text-xs text-slate-500">
            {t('The data exists. It\'s just scattered.')} 
            {currentStep >= 3 && <span className="text-emerald-600 ml-1">✓</span>}
          </p>
        </div>
      )}
    </div>
  );
}

export default KenyaMapAnimation;