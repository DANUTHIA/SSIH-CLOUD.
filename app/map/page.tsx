'use client';

import { useEffect, useEffectEvent, useRef, useState, Suspense } from 'react';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { supabase } from '../lib/supabase';
import { useRouter, useSearchParams } from 'next/navigation';
import WorkspaceShell from '../../components/WorkspaceShell';
import 'leaflet/dist/leaflet.css';

function MapContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const docId = searchParams.get('id');
  
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);
  const layerGroup = useRef<LayerGroup | null>(null);
  
  const [docData, setDocData] = useState<{ title: string; county: string; category: string; geom: unknown } | null>(null);
  const [status, setStatus] = useState('Initializing Map Engine...');
  const [isOverlayLoading, setIsOverlayLoading] = useState(false);
  const [isEncroachmentLoading, setIsEncroachmentLoading] = useState(false);

  const loadParcelData = useEffectEvent(async () => {
    if (!docId) {
      setStatus('No document ID provided.');
      return;
    }

    if (!supabase) {
      setStatus('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }

    setStatus('Fetching spatial geometry from PostGIS...');
    const leafletModule = await import('leaflet');
    const L = leafletModule.default;
    const { data: doc, error: docErr } = await supabase
      .from('spatial_documents')
      .select('*')
      .eq('id', docId)
      .single();

    if (docErr || !doc) {
      setStatus(`Error: ${docErr?.message || 'Document not found'}`);
      return;
    }

    setDocData(doc);
    if (doc.geom) {
      const docLayer = L.geoJSON(doc.geom, {
        style: { color: "#16a34a", weight: 3, fillOpacity: 0.35 }
      }).bindPopup(`<b>${doc.title}</b><br>County: ${doc.county}`).addTo(layerGroup.current!);

      mapInstance.current?.fitBounds(docLayer.getBounds(), { padding: [50, 50] });
      setStatus(`Rendered ${doc.title}. Ready for overlay analysis.`);
    } else {
      setStatus(`${doc.title} has metadata, but no spatial coordinates are digitized yet.`);
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !mapRef.current) return;

    // Dynamically import Leaflet to prevent Next.js server-side crashes
    import('leaflet').then((leafletModule) => {
      const mapElement = mapRef.current;
      if (!mapElement) return;
      const L = leafletModule.default;
      if (!mapInstance.current) {
        // Initialize Map
        mapInstance.current = L.map(mapElement).setView([-0.29, 36.09], 11);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 19,
          attribution: 'Tiles © Esri'
        }).addTo(mapInstance.current);

        layerGroup.current = L.layerGroup().addTo(mapInstance.current);
      }

      void loadParcelData();
    });

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, [docId]);

  const loadCorridors = async () => {
    if (!mapInstance.current) return;
    if (!supabase) {
      setStatus('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }
    setStatus('Loading KeNHA Corridors...');
    setIsOverlayLoading(true);
    
    try {
      // Import Leaflet dynamically for the button click
      const leafletModule = await import('leaflet');
      const L = leafletModule.default;

      const { data, error } = await supabase.from('parastatal_corridors').select('*');
      if (error) return setStatus(`Error: ${error.message}`);

      data.forEach(item => {
        L.geoJSON(item.geom, {
          style: { color: "#d97706", weight: 3, fillColor: "#fbbf24", fillOpacity: 0.45 }
        }).bindPopup(`<b>${item.agency} Corridor Reserve</b><br>${item.corridor_name}`).addTo(layerGroup.current!);
      });
      
      setStatus(`Overlayed ${data.length} corridor reserves.`);
    } finally {
      setIsOverlayLoading(false);
    }
  };

  const runEncroachmentCheck = async () => {
    if (!mapInstance.current || !docData?.geom) {
      setStatus('No active target geometry to check.');
      return;
    }
    if (!supabase) {
      setStatus('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON KEY.');
      return;
    }

    setStatus('Running encroachment check (ST_Intersects)...');
    setIsEncroachmentLoading(true);

    try {
      const { data: corridors, error } = await supabase
        .from('parastatal_corridors')
        .select('*');

      if (error) return setStatus(`Error: ${error.message}`);

      const leafletModule = await import('leaflet');
      const L = leafletModule.default;

      const targetGeom = L.geoJSON(docData.geom as any);
      const targetBounds = targetGeom.getBounds();

      const intersecting: any[] = [];
      corridors.forEach((item) => {
        if (!item.geom) return;
        const corridorLayer = L.geoJSON(item.geom);
        const corridorBounds = corridorLayer.getBounds();
        if (targetBounds.intersects(corridorBounds)) {
          intersecting.push(item);
        }
      });

      if (intersecting.length === 0) {
        setStatus(`Encroachment check complete: ${corridors.length} corridors scanned, no intersections found.`);
      } else {
        setStatus(`Encroachment check complete: ${intersecting.length} corridor(s) intersect the target area.`);
        intersecting.forEach((item) => {
          L.geoJSON(item.geom, {
            style: { color: "#dc2626", weight: 3, fillColor: "#fecaca", fillOpacity: 0.5 }
          }).bindPopup(`<b>Encroachment: ${item.corridor_name || item.agency}</b>`).addTo(layerGroup.current!);
        });
      }
    } catch (e) {
      setStatus(`Encroachment check failed: ${e instanceof Error ? e.message : 'Unknown error'}`);
    } finally {
      setIsEncroachmentLoading(false);
    }
  };

  return (
    <WorkspaceShell compact>
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col bg-[#F7F4EC] lg:flex-row">
      <div className="flex h-[48%] w-full shrink-0 flex-col border-b border-[#1E7A55]/20 bg-[#F7F4EC] lg:h-full lg:w-[340px] lg:border-b-0 lg:border-r">
        <div className="border-b border-[#1E7A55]/20 p-5">
          <button 
            onClick={() => router.push('/dashboard')}
            className="mb-4 flex min-h-[44px] items-center text-xs font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55]"
          >
            ← Back to Database
          </button>
          <h2 className="text-base font-bold leading-tight text-[#0D3C25]">Spatial overlay viewer</h2>
          <p className="mt-1 text-xs text-[#0D3C25]/60">PostGIS spatial record</p>
        </div>
        
        <div className="flex-1 overflow-y-auto p-5">
          {docData && (
            <div className="mb-5 border border-[#1E7A55]/20 bg-[#F7F4EC] p-3">
              <h3 className="mb-2 text-xs font-semibold text-[#0D3C25]/60">Active target</h3>
              <p className="text-xs font-semibold text-[#0D3C25]">{docData.title}</p>
              <p className="mt-1 text-xs text-[#0D3C25]/60">{docData.county} · {docData.category}</p>
            </div>
          )}

          <h3 className="mb-3 text-xs font-semibold text-[#0D3C25]/60">Overlay controls</h3>
          <button 
            onClick={loadCorridors}
            disabled={isOverlayLoading}
            className="mb-3 min-h-[44px] w-full border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-xs font-semibold text-[#0D3C25] transition-colors hover:bg-[#0D3C25]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Overlay KeNHA Road Reserves
          </button>
          
          <button 
            onClick={runEncroachmentCheck}
            disabled={isEncroachmentLoading}
            className="mb-3 min-h-[44px] w-full border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-xs font-semibold text-[#0D3C25] transition-colors hover:bg-[#0D3C25]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Run Encroachment Check
          </button>
        </div>

        <div className="border-t border-[#1E7A55]/20 bg-[#F7F4EC] p-4 text-xs leading-relaxed">
          <span className={status.includes('Error') || status.includes('Warning') ? 'text-[#991B1B]' : 'text-[#1E7A55]'}>
            <span className="font-semibold">Status · </span>{status}
          </span>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 bg-[#F7F4EC]">
        <div ref={mapRef} className="absolute inset-0" />
      </div>
    </div>
    </WorkspaceShell>
  );
}

// Next.js requires useSearchParams to be wrapped in a Suspense boundary
export default function MapPage() {
  return (
    <Suspense fallback={<WorkspaceShell compact aria-busy="true">
      <main className="min-h-[calc(100vh-4rem)] bg-[#F7F4EC] px-4 py-5 sm:px-6 lg:px-8" aria-hidden="true">
        <div className="mx-auto grid max-w-[1400px] gap-5">
          <div className="min-h-[420px] border border-[#1E7A55]/20 bg-[#F7F4EC] p-5">
            <div className="h-4 w-2/3 animate-pulse bg-[#1E7A55]/15" />
            <div className="mt-3 h-3 w-1/3 animate-pulse bg-[#1E7A55]/10" />
            <div className="mt-8 h-64 animate-pulse bg-[#0D3C25]/5" />
          </div>
        </div>
      </main>
    </WorkspaceShell>}>
      <MapContent />
    </Suspense>
  );
}
