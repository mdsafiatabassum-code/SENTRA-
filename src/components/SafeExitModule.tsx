import React, { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Hospital,
  MapPin,
  Phone,
  Pill,
  Shield,
  Store,
} from 'lucide-react';

interface SafeExitModuleProps {
  mapsEnabled: boolean;
  userCoords: { lat: number; lng: number } | null;
  onRequestLocation: () => void;
}

type PlaceCategory = 'all' | 'hospital' | 'police' | 'pharmacy' | 'transit_station';

interface NearbyPlaceItem {
  id: string;
  name: string;
  address: string;
  category: string;
  distanceMeters: number | null;
  lat: number;
  lng: number;
  phone?: string;
  googleMapsURI?: string;
}

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const PlacesSearcher: React.FC<{
  coords: { lat: number; lng: number };
  category: PlaceCategory;
  onResults: (items: NearbyPlaceItem[], err: string | null) => void;
  onLoading: (loading: boolean) => void;
}> = ({ coords, category, onResults, onLoading }) => {
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const types =
      category === 'all'
        ? ['hospital', 'police', 'pharmacy', 'transit_station']
        : [category];

    const PlaceCls = placesLib.Place as unknown as {
      searchNearby?: (req: {
        fields: string[];
        locationRestriction: {
          center: { lat: number; lng: number };
          radius: number;
        };
        includedPrimaryTypes: string[];
        maxResultCount: number;
      }) => Promise<{
        places: Array<{
          id?: string;
          displayName?: string;
          formattedAddress?: string;
          primaryType?: string;
          location?: { lat: () => number; lng: () => number };
          nationalPhoneNumber?: string;
          googleMapsURI?: string;
        }>;
      }>;
    };

    if (!PlaceCls?.searchNearby) {
      onResults([], 'Places searchNearby is unavailable in this session.');
      return;
    }

    onLoading(true);
    PlaceCls.searchNearby({
      fields: [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'primaryType',
        'nationalPhoneNumber',
        'googleMapsURI',
      ],
      locationRestriction: {
        center: coords,
        radius: 3000,
      },
      includedPrimaryTypes: types,
      maxResultCount: 12,
    })
      .then(({ places }) => {
        if (cancelled) return;
        const mapped: NearbyPlaceItem[] = (places || [])
          .filter((p) => p.location)
          .map((p, idx) => {
            const pLat = p.location!.lat();
            const pLng = p.location!.lng();
            return {
              id: p.id || `place-${idx}`,
              name: p.displayName || 'Public Location',
              address: p.formattedAddress || 'Address available in Maps',
              category: p.primaryType || 'public_location',
              distanceMeters: haversineMeters(coords.lat, coords.lng, pLat, pLng),
              lat: pLat,
              lng: pLng,
              phone: p.nationalPhoneNumber,
              googleMapsURI: p.googleMapsURI,
            };
          })
          .sort(
            (a, b) => (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999)
          );
        onResults(mapped, null);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onResults([], `Unable to load nearby places: ${msg}`);
      })
      .finally(() => {
        if (!cancelled) onLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, coords, category, onResults, onLoading]);

  return null;
};

export const SafeExitModule: React.FC<SafeExitModuleProps> = ({
  mapsEnabled,
  userCoords,
  onRequestLocation,
}) => {
  const [category, setCategory] = useState<PlaceCategory>('all');
  const [places, setPlaces] = useState<NearbyPlaceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

  const handleResults = React.useCallback(
    (items: NearbyPlaceItem[], err: string | null) => {
      setPlaces(items);
      setSearchError(err);
    },
    []
  );

  const buildExternalSearchUrl = (queryText: string) => {
    const q = userCoords
      ? `${queryText} near ${userCoords.lat},${userCoords.lng}`
      : queryText;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#22D3EE]" />
              Safe Exit Intelligence
            </h2>
            <p className="text-xs text-[#94A3B8] max-w-2xl">
              Identify nearby hospitals, police stations, 24-hour pharmacies,
              and staffed public transit hubs. SENTRA only displays verified
              Google Places results when available and never fabricates safe
              locations.
            </p>
          </div>
          {!userCoords && (
            <button
              type="button"
              onClick={onRequestLocation}
              className="px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Grant Location for Nearby Search
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'All Public Safe Exits', Compass],
              ['hospital', 'Hospitals', Hospital],
              ['police', 'Police Stations', Shield],
              ['pharmacy', 'Pharmacies', Pill],
              ['transit_station', 'Transit Hubs', Store],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                category === key
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#080B16] border border-white/10 text-[#94A3B8] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Map + Verified Places OR Honest Fallback */}
      {mapsEnabled && userCoords ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {loading && (
              <div className="rounded-xl border border-white/10 bg-[#101629] p-4 text-xs text-[#94A3B8]">
                Searching nearby public assistance venues via Google Places...
              </div>
            )}
            {searchError && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                {searchError}
              </div>
            )}
            {!loading && !searchError && places.length === 0 && (
              <div className="rounded-xl border border-white/10 bg-[#101629] p-5 text-xs text-[#94A3B8]">
                No nearby venues returned for this filter within 3 km.
              </div>
            )}
            {places.map((place) => (
              <div
                key={place.id}
                onClick={() => setSelectedPlaceId(place.id)}
                className={`rounded-xl border p-4 space-y-2 cursor-pointer transition-colors ${
                  selectedPlaceId === place.id
                    ? 'border-[#22D3EE] bg-[#101629]'
                    : 'border-white/10 bg-[#101629]/80 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-sm text-white">
                    {place.name}
                  </div>
                  {place.distanceMeters !== null && (
                    <span className="font-mono text-xs text-[#22D3EE] tabular-nums whitespace-nowrap">
                      {place.distanceMeters < 1000
                        ? `${place.distanceMeters} m`
                        : `${(place.distanceMeters / 1000).toFixed(1)} km`}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#94A3B8]">{place.address}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  {place.phone && (
                    <a
                      href={`tel:${place.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
                    >
                      <Phone className="w-3 h-3" />
                      {place.phone}
                    </a>
                  )}
                  <a
                    href={
                      place.googleMapsURI ||
                      `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline font-medium"
                  >
                    Get Directions
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] overflow-hidden min-h-[460px]">
            <GoogleMap
              defaultCenter={userCoords}
              defaultZoom={14}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '460px' }}
            >
              <PlacesSearcher
                coords={userCoords}
                category={category}
                onResults={handleResults}
                onLoading={setLoading}
              />
              <AdvancedMarker position={userCoords}>
                <Pin
                  background="#8B5CF6"
                  glyphColor="#FFF"
                  borderColor="#080B16"
                />
              </AdvancedMarker>
              {places.map((p) => (
                <AdvancedMarker
                  key={p.id}
                  position={{ lat: p.lat, lng: p.lng }}
                  onClick={() => setSelectedPlaceId(p.id)}
                >
                  <Pin
                    background={selectedPlaceId === p.id ? '#22D3EE' : '#0F172A'}
                    glyphColor={selectedPlaceId === p.id ? '#080B16' : '#22D3EE'}
                    borderColor="#22D3EE"
                  />
                </AdvancedMarker>
              ))}
            </GoogleMap>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <MapPin className="w-4 h-4 text-[#22D3EE]" />
              <span>
                {!mapsEnabled
                  ? 'Google Maps Places API not active in this preview'
                  : 'Browser Location Permission Required'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              To uphold strict accuracy, SENTRA never fabricates local hospital,
              police, or pharmacy listings. Grant browser location or open a
              direct verified Maps search for your current area:
            </p>
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              {[
                ['Nearest Hospital / ER', 'hospital emergency room open now'],
                ['Nearest Police Station', 'police station'],
                ['24-Hour Pharmacy', '24 hour pharmacy'],
                ['Open Transit / Public Hub', 'transit station or 24 hour grocery'],
              ].map(([title, q]) => (
                <a
                  key={title}
                  href={buildExternalSearchUrl(q)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080B16] hover:border-[#22D3EE] p-3.5 text-xs font-medium text-white transition-colors"
                >
                  <span>{title}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#22D3EE]" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">
              Verified Public Assistance &amp; Support Lines
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl bg-[#080B16] border border-white/10 p-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">
                    Immediate Local Emergency
                  </div>
                  <div className="text-[#94A3B8]">Police · Fire · Medical</div>
                </div>
                <a
                  href="tel:911"
                  className="px-3 py-1.5 rounded-lg bg-[#EF4444] text-white font-semibold"
                >
                  Call 911 / 112
                </a>
              </div>

              <div className="rounded-xl bg-[#080B16] border border-white/10 p-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">
                    National Domestic Violence Hotline (US)
                  </div>
                  <div className="text-[#94A3B8]">24/7 Confidential Support</div>
                </div>
                <a
                  href="tel:18007997233"
                  className="font-mono text-[#22D3EE] hover:underline"
                >
                  1-800-799-7233
                </a>
              </div>

              <div className="rounded-xl bg-[#080B16] border border-white/10 p-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">
                    RAINN National Sexual Assault Hotline (US)
                  </div>
                  <div className="text-[#94A3B8]">24/7 Confidential Support</div>
                </div>
                <a
                  href="tel:18006564673"
                  className="font-mono text-[#22D3EE] hover:underline"
                >
                  1-800-656-4673
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
