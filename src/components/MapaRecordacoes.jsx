import { useEffect } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';

function CentralizarMapa({ centro }) {
  const map = useMap();

  useEffect(() => {
    map.setView(centro, 12);
  }, [centro, map]);

  return null;
}

export default function MapaRecordacoes({ registos }) {
  const registosComLocalizacao = registos.filter((registo) => (
    typeof registo.latitude === 'number' && typeof registo.longitude === 'number'
  ));

  if (registosComLocalizacao.length === 0) return null;

  const centro = [registosComLocalizacao[0].latitude, registosComLocalizacao[0].longitude];

  return (
    <section>
      <h2 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5 mb-3">
        <MapPin size={16} /> Mapa de Recordações
      </h2>
      <div className="h-72 overflow-hidden rounded-2xl border border-slate-700 relative z-0">
        <MapContainer center={centro} zoom={12} className="h-full w-full">
          <CentralizarMapa centro={centro} />
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={19}
          />
          {registosComLocalizacao.map((registo) => (
            <CircleMarker
              key={registo.id}
              center={[registo.latitude, registo.longitude]}
              radius={8}
              pathOptions={{ color: '#22d3ee', fillColor: '#06b6d4', fillOpacity: 0.85 }}
            >
              <Popup>
                <div className="max-w-44">
                  {registo.fotoUrl && (
                    <img src={registo.fotoUrl} alt="" className="w-full rounded-md mb-2" />
                  )}
                  <p className="text-xs font-semibold">{registo.conteudo || 'Recordação da viagem'}</p>
                  {registo.cidades_roteiro?.nome_cidade && (
                    <p className="text-[11px] mt-1">{registo.cidades_roteiro.nome_cidade}</p>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </section>
  );
}
