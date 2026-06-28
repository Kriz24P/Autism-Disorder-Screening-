import { useState, useEffect, useRef } from 'react'
import { MapPin, Navigation, Star, Clock, ExternalLink, AlertCircle, Loader, Phone, Building2 } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import fallbackClinicsData from './fallbackClinics.json'

// Fix Leaflet's default marker icon path issue with bundlers
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

/** Haversine formula to compute distance between two coordinates in km */
function getHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  return R * c;
}

/** Get the nearest verified clinics from the static database */
function getFallbackClinicsNear(lat, lng) {
  return fallbackClinicsData
    .map(c => ({
      ...c,
      distance: getHaversineDistance(lat, lng, c.lat, c.lng)
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 15);
}

/** Build Overpass QL query for healthcare near a point */
function buildOverpassQuery(lat, lng, radiusM = 10000) {
  return `
    [out:json][timeout:25];
    (
      node["amenity"~"clinic|hospital|doctors|pharmacy"]["healthcare"!="no"](around:${radiusM},${lat},${lng});
      node["healthcare"~"clinic|hospital|centre|doctor"](around:${radiusM},${lat},${lng});
      node["name"~"autism|asd|spectrum|child|pediatric|developmental|psychology|psychiatr",i](around:${radiusM},${lat},${lng});
    );
    out body 30;
  `.trim()
}

/** Map an Overpass node to a clean clinic object */
function nodeToClinic(node) {
  const t = node.tags || {}
  const name = t.name || t['name:en'] || 'Healthcare Facility'
  const type = t.healthcare || t.amenity || 'clinic'
  const address = [
    t['addr:housenumber'],
    t['addr:street'],
    t['addr:city'],
  ].filter(Boolean).join(' ') || t['addr:full'] || ''

  return {
    id:       node.id,
    name,
    type:     type.replace(/_/g, ' '),
    address,
    phone:    t.phone || t['contact:phone'] || null,
    website:  t.website || t['contact:website'] || null,
    lat:      node.lat,
    lng:      node.lon,
    tags:     t,
  }
}

/** Custom coloured circle marker */
function makeClinicIcon(index) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:28px;height:28px;border-radius:50%;
      background:linear-gradient(135deg,#10b981,#059669);
      color:white;font-size:11px;font-weight:700;
      display:flex;align-items:center;justify-content:center;
      border:2px solid #fff;
      box-shadow:0 2px 8px rgba(0,0,0,0.35);
    ">${index + 1}</div>`,
    iconSize:   [28, 28],
    iconAnchor: [14, 14],
  })
}

/** User's location pulsing dot */
const userIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:16px;height:16px;border-radius:50%;
    background:#6366f1;
    border:3px solid #fff;
    box-shadow:0 0 0 6px rgba(99,102,241,0.25);
  "></div>`,
  iconSize:   [16, 16],
  iconAnchor: [8, 8],
})


export default function NearbyClinics() {
  const [status, setStatus]         = useState('loading') // loading | success | error
  const [clinics, setClinics]       = useState([])
  const [errorMsg, setErrorMsg]     = useState('')
  const [selected, setSelected]     = useState(null)
  const [userCoords, setUserCoords] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  const mapRef      = useRef(null)
  const mapObj      = useRef(null)
  const markersRef  = useRef([])

  /* ─── Auto-fetch on mount ─────────────────────────────────────── */
  useEffect(() => {
    triggerGeolocation()
  }, [])

  function onGeoError(err) {
    if (err.code === 1) {
      setErrorMsg('Location access denied. Please enter a city or postcode in the search bar below to find clinics.')
    } else {
      setErrorMsg('Could not determine your location. Please enter a city or postcode in the search bar below.')
    }
    setStatus('error')
  }

  async function fetchClinics(lat, lng) {
    setStatus('loading')
    setErrorMsg('')
    try {
      const query  = buildOverpassQuery(lat, lng)
      const res    = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body:   `data=${encodeURIComponent(query)}`,
        headers: { 
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'AutismScreeningPortal/1.0 (contact: clinical-portal@example.com)'
        },
      })
      if (!res.ok) throw new Error('Overpass server error')
      const data   = await res.json()
      let items  = (data.elements || [])
        .map(nodeToClinic)
        .filter(c => c.name !== 'Healthcare Facility' || c.address)
        // deduplicate by name
        .filter((c, i, arr) => arr.findIndex(x => x.name === c.name) === i)
        .slice(0, 12)

      if (items.length === 0) {
        items = getFallbackClinicsNear(lat, lng)
        setErrorMsg('No local clinics found. Showing verified national reference centers instead.')
      }
      setClinics(items)
      setStatus('success')
    } catch (e) {
      console.warn("Overpass API failed, using static fallback clinics:", e)
      setClinics(getFallbackClinicsNear(lat, lng))
      setErrorMsg('Live clinic database is temporarily offline. Showing verified reference centers.')
      setStatus('success')
    }
  }

  async function onGotPosition(pos) {
    const { latitude: lat, longitude: lng } = pos.coords
    setUserCoords({ lat, lng })
    await fetchClinics(lat, lng)
  }

  async function handleManualSearch() {
    if (!searchQuery.trim()) return
    setStatus('loading')
    setErrorMsg('')
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`, {
        headers: { 
          'Accept-Language': 'en',
          'User-Agent': 'AutismScreeningPortal/1.0 (contact: clinical-portal@example.com)'
        }
      })
      const data = await res.json()
      if (data && data.length > 0) {
        const { lat, lon } = data[0]
        const latitude = parseFloat(lat)
        const longitude = parseFloat(lon)
        setUserCoords({ lat: latitude, lng: longitude })
        await fetchClinics(latitude, longitude)
      } else {
        setClinics(getFallbackClinicsNear(40.7601, -73.9696))
        setUserCoords({ lat: 40.7601, lng: -73.9696 })
        setErrorMsg('Location not found. Showing verified reference centers.')
        setStatus('success')
      }
    } catch (e) {
      console.warn("Geocoding failed, using static fallback clinics:", e)
      setClinics(getFallbackClinicsNear(40.7601, -73.9696))
      setUserCoords({ lat: 40.7601, lng: -73.9696 })
      setErrorMsg('Geocoding service unavailable. Showing verified reference centers.')
      setStatus('success')
    }
  }

  function triggerGeolocation() {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser. Please search manually.')
      setStatus('error')
      return
    }
    setStatus('loading')
    setErrorMsg('')
    navigator.geolocation.getCurrentPosition(onGotPosition, onGeoError, {
      enableHighAccuracy: true,
      timeout: 12000,
    })
  }

  /* ─── Build / update Leaflet map ──────────────────────────────── */
  useEffect(() => {
    if (status !== 'success' || !mapRef.current || !userCoords) return
    if (mapObj.current) { mapObj.current.remove(); mapObj.current = null }

    const map = L.map(mapRef.current, {
      center:           [userCoords.lat, userCoords.lng],
      zoom:             13,
      zoomControl:      true,
      scrollWheelZoom:  true,
    })
    mapObj.current = map

    // Google Maps tile layer
    L.tileLayer(
      'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
      {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        attribution: '&copy; Google Maps'
      }
    ).addTo(map)

    // User marker
    L.marker([userCoords.lat, userCoords.lng], { icon: userIcon })
      .addTo(map)
      .bindPopup('<b>📍 Your Location</b>')

    // Clinic markers
    markersRef.current = clinics.map((c, i) => {
      const marker = L.marker([c.lat, c.lng], { icon: makeClinicIcon(i) })
        .addTo(map)
        .bindPopup(`<b>${c.name}</b><br/>${c.address || c.type}`)
      marker.on('click', () => setSelected(c))
      return marker
    })

    // Fit map to show everything
    if (clinics.length > 0) {
      const allPoints = [
        [userCoords.lat, userCoords.lng],
        ...clinics.map(c => [c.lat, c.lng]),
      ]
      map.fitBounds(allPoints, { padding: [32, 32] })
    }

    return () => { if (mapObj.current) { mapObj.current.remove(); mapObj.current = null } }
  }, [status, clinics, userCoords])

  /* ─── Pan to selected clinic ──────────────────────────────────── */
  useEffect(() => {
    if (!selected || !mapObj.current) return
    mapObj.current.flyTo([selected.lat, selected.lng], 15, { duration: 0.8 })
    markersRef.current[clinics.indexOf(selected)]?.openPopup()
  }, [selected])

  /* ─── Helpers ─────────────────────────────────────────────────── */
  function getDirections(c) {
    window.open(
      `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lng}&destination=${c.lat},${c.lng}`,
      '_blank', 'noopener'
    )
  }
  function viewOnMap(c) {
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`,
      '_blank', 'noopener'
    )
  }

  /* ─── Render ──────────────────────────────────────────────────── */
  return (
    <section className="clinics-section animate-fade-in">
      <div className="clinics-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h3 className="clinics-title">
            <MapPin size={20} style={{ color: '#ef4444', marginRight: '0.5rem', flexShrink: 0 }} />
            Autism & Healthcare Clinics Near You
          </h3>
          <p className="clinics-subtitle">
            {status === 'loading' && 'Searching healthcare facilities…'}
            {status === 'success' && clinics.length > 0 && `Found ${clinics.length} nearby healthcare facilities · Powered by Google Maps`}
            {status === 'success' && clinics.length === 0 && 'No specific ASD clinics found nearby — try the resource links or search another location.'}
            {status === 'error' && 'Search or location unavailable.'}
          </p>
        </div>
      </div>

      {/* Manual Search and Locate Me bar */}
      <div className="clinics-search-bar" style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', maxWidth: '600px', width: '100%', flexWrap: 'wrap' }}>
        <div className="form-group-wrapper" style={{ flex: 1, minWidth: '240px' }}>
          <MapPin className="form-group-icon" size={16} />
          <input
            type="text"
            placeholder="Search by city, postcode, or address..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleManualSearch()}
            className="form-input form-input-sleek"
            style={{ borderRadius: '12px', paddingTop: '0.8rem', paddingBottom: '0.8rem' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            className="btn btn-primary"
            onClick={handleManualSearch}
            disabled={status === 'loading' || !searchQuery.trim()}
            style={{ width: 'auto', padding: '0 1.5rem', borderRadius: '12px', fontSize: '0.92rem', height: '46px', margin: 0 }}
          >
            Search
          </button>
          <button
            className="btn-icon"
            onClick={triggerGeolocation}
            disabled={status === 'loading'}
            title="Use current location"
            style={{ borderRadius: '12px', padding: '0 1rem', height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <Navigation size={16} />
          </button>
        </div>
      </div>

      {/* Info warning when using fallback clinics */}
      {status === 'success' && errorMsg && (
        <div className="clinics-error" style={{ background: 'rgba(245,158,11,0.08)', borderColor: 'rgba(245,158,11,0.3)', color: '#d97706', marginBottom: '1.5rem' }}>
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Error */}
      {status === 'error' && (
        <div className="clinics-error">
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Loading skeleton */}
      {status === 'loading' && (
        <div className="clinics-loading-state">
          <div className="clinics-map-wrapper" style={{ height: 280 }}>
            <div className="clinics-map-loading">
              <div style={{ textAlign: 'center' }}>
                <Loader size={28} className="spin-icon" style={{ color: 'var(--primary-glow)', marginBottom: '0.75rem' }} />
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0 }}>Getting your location…</p>
              </div>
            </div>
          </div>
          <div className="clinics-grid">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="clinic-card clinic-skeleton">
                <div className="skeleton-line short" />
                <div className="skeleton-line" />
                <div className="skeleton-line medium" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {status === 'success' && (
        <div className="clinics-results">
          <div className="clinics-map-wrapper">
            <div ref={mapRef} className="clinics-map" />
          </div>

          {clinics.length === 0 ? (
            <div className="clinics-empty">
              <Building2 size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
              <p>No specialist clinics found in your immediate area.</p>
              <a href="https://www.autismspeaks.org/resource-guide" target="_blank" rel="noopener noreferrer" className="clinics-external-link">
                Search the Autism Speaks Resource Guide →
              </a>
            </div>
          ) : (
            <div className="clinics-grid">
              {clinics.map((clinic, idx) => (
                <div
                  key={clinic.id}
                  className={`clinic-card ${selected?.id === clinic.id ? 'clinic-card-selected' : ''}`}
                  onClick={() => setSelected(clinic)}
                >
                  <div className="clinic-card-header">
                    <span className="clinic-index">{idx + 1}</span>
                    <div className="clinic-type-badge">
                      <Building2 size={11} />
                      {clinic.type}
                    </div>
                  </div>
                  <div className="clinic-card-body">
                    <h4 className="clinic-name">{clinic.name}</h4>
                    {clinic.address && <p className="clinic-address"><MapPin size={10} style={{ flexShrink: 0 }} /> {clinic.address}</p>}
                    {clinic.phone   && <p className="clinic-address"><Phone size={10} style={{ flexShrink: 0 }} /> {clinic.phone}</p>}
                  </div>
                  <div className="clinic-card-actions">
                    <button className="clinic-action-btn directions" onClick={e => { e.stopPropagation(); getDirections(clinic) }}>
                      <Navigation size={12} /> Directions
                    </button>
                    <button className="clinic-action-btn view" onClick={e => { e.stopPropagation(); viewOnMap(clinic) }}>
                      <ExternalLink size={12} /> Map
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
