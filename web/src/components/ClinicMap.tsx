"use client";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { useEffect } from "react";

export type Place = { id: string; name: string; kind: string; lat: number; lng: number; address?: string; phone?: string; dist?: number };

const dot = (color: string) =>
  L.divIcon({ className: "", html: `<span style="display:block;width:16px;height:16px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] });
const ICONS = { me: dot("#c0623d"), place: dot("#0f5a52"), active: dot("#1d2a2a") };

function Fit({ center, places }: { center: [number, number]; places: Place[] }) {
  const map = useMap();
  useEffect(() => {
    const pts = [center, ...places.slice(0, 15).map((p) => [p.lat, p.lng] as [number, number])];
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 15 });
    else map.setView(center, 13);
  }, [center, places, map]);
  return null;
}

export default function ClinicMap({ center, places, active, onSelect }: { center: [number, number]; places: Place[]; active?: string; onSelect: (id: string) => void }) {
  return (
    <MapContainer center={center} zoom={13} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Marker position={center} icon={ICONS.me} />
      {places.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lng]} icon={p.id === active ? ICONS.active : ICONS.place} eventHandlers={{ click: () => onSelect(p.id) }}>
          <Popup>{p.name}</Popup>
        </Marker>
      ))}
      <Fit center={center} places={places} />
    </MapContainer>
  );
}
