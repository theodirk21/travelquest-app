import { useState, useEffect } from 'react';
import { ChevronDown, ExternalLink, Loader2, MapPin, Navigation, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

function criarUrlNominatim(consulta, parametros = {}) {
  const query = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    q: consulta,
    ...parametros,
  });

  return `https://nominatim.openstreetmap.org/search?${query.toString()}`;
}

export default function MapaViagem({
  cidadeAtiva,
  paisPrincipal,
  viagemId,
  userId,
  podeEditarLink,
  salvandoLink,
  linkSalvo,
  erroLink,
  onLinkChange,
  onSalvarLink,
}) {
  const [locais, setLocais] = useState([]);
  const [nomeLocal, setNomeLocal] = useState('');
  const [salvandoLocal, setSalvandoLocal] = useState(false);
  const [guardandoLocal, setGuardandoLocal] = useState(false);
  const [resultadosBusca, setResultadosBusca] = useState([]);
  const [estadoEditorLink, setEstadoEditorLink] = useState({
    cidadeId: cidadeAtiva.id,
    aberto: podeEditarLink && !cidadeAtiva.link_maps,
  });
  const [erro, setErro] = useState('');
  const contextoCidade = [cidadeAtiva?.nome_cidade, paisPrincipal].filter(Boolean).join(', ');
  const linkEditorAberto = estadoEditorLink.cidadeId === cidadeAtiva.id
    ? estadoEditorLink.aberto
    : podeEditarLink && !cidadeAtiva.link_maps;

  useEffect(() => {
    let ativo = true;

    async function carregarLocais() {
      if (!cidadeAtiva?.id) return;

      const { data, error } = await supabase
        .from('locais_viagem')
        .select('id, nome, endereco, latitude, longitude, criado_por')
        .eq('cidade_id', cidadeAtiva.id)
        .order('created_at', { ascending: false });

      if (!ativo) return;
      if (error) {
        console.error('Erro ao carregar locais guardados:', error);
        setErro('Não foi possível carregar os locais guardados.');
        return;
      }

      setLocais(data ?? []);
    }

    void carregarLocais();
    return () => {
      ativo = false;
    };
  }, [cidadeAtiva?.id]);

  const adicionarLocal = async (event) => {
    event.preventDefault();
    const busca = nomeLocal.trim();
    if (!busca || !cidadeAtiva?.id) return;

    setSalvandoLocal(true);
    setErro('');
    try {
      const resposta = await fetch(criarUrlNominatim(busca));
      if (!resposta.ok) throw new Error('Não foi possível procurar esse local.');

      const resultados = await resposta.json();
      if (resultados.length === 0) throw new Error('Local não encontrado. Tente informar um nome mais específico.');

      setResultadosBusca(resultados);
    } catch (error) {
      console.error('Erro ao procurar local:', error);
      setErro(error.message || 'Não foi possível procurar o local.');
    } finally {
      setSalvandoLocal(false);
    }
  };

  const guardarLocal = async (resultado) => {
    if (!cidadeAtiva?.id) return;

    setGuardandoLocal(true);
    setErro('');
    try {
      const novoLocal = {
        viagem_id: viagemId,
        cidade_id: cidadeAtiva.id,
        criado_por: userId,
        nome: resultado.name || nomeLocal.trim(),
        endereco: resultado.display_name,
        latitude: Number(resultado.lat),
        longitude: Number(resultado.lon),
      };
      const { data, error } = await supabase
        .from('locais_viagem')
        .insert(novoLocal)
        .select('id, nome, endereco, latitude, longitude, criado_por')
        .single();

      if (error) throw error;
      setLocais((atuais) => [data, ...atuais]);
      setNomeLocal('');
      setResultadosBusca([]);
    } catch (error) {
      console.error('Erro ao guardar local:', error);
      setErro(error.message || 'Não foi possível guardar o local.');
    } finally {
      setGuardandoLocal(false);
    }
  };

  const abrirNoGoogleMaps = (local) => {
    const destino = `${local.nome}, ${local.endereco}`;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const removerLocal = async (id) => {
    const { error } = await supabase.from('locais_viagem').delete().eq('id', id);
    if (error) {
      console.error('Erro ao remover local:', error);
      setErro('Não foi possível remover o local.');
      return;
    }

    setLocais((atuais) => atuais.filter((local) => local.id !== id));
  };

  return (
    <section className="bg-slate-800/70 border border-slate-700 p-4 rounded-2xl">
      <div className="mb-3">
        <h2 className="font-bold text-slate-100 flex items-center gap-2">
          <MapPin className="text-cyan-400" /> Lugares para visitar em {cidadeAtiva?.nome_cidade}
        </h2>
      </div>
      <div className="mb-3 flex gap-2">
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contextoCidade)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-500/15 px-2 py-2 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
        >
          <Navigation size={13} /> Abrir no Google Maps
        </a>
      </div>
      {erro && (
        <p className="mb-3 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200">{erro}</p>
      )}

      <form onSubmit={adicionarLocal} className="flex gap-2 mb-3">
        <input
          value={nomeLocal}
          onChange={(event) => {
            setNomeLocal(event.target.value);
            setResultadosBusca([]);
          }}
          placeholder="Lugar que quero visitar"
          maxLength={120}
          className="min-w-0 flex-1 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={salvandoLocal || guardandoLocal || !nomeLocal.trim()}
          className="px-3 rounded-xl bg-cyan-500 text-slate-950 disabled:opacity-50"
          aria-label="Procurar local"
        >
          {salvandoLocal ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />}
        </button>
      </form>

      {resultadosBusca.length > 0 && (
        <div className="mb-3 space-y-2">
          <p className="text-[11px] text-slate-400">Selecione o lugar correto para guardar na viagem:</p>
          {resultadosBusca.map((resultado) => (
            <button
              key={resultado.place_id}
              type="button"
              onClick={() => void guardarLocal(resultado)}
              disabled={guardandoLocal}
              className="w-full p-2.5 rounded-xl border border-slate-700 bg-slate-900/50 text-left hover:border-cyan-400/60 disabled:opacity-50"
            >
              <p className="text-xs font-semibold text-slate-100 truncate">{resultado.name || nomeLocal.trim()}</p>
              <p className="text-[10px] text-slate-400 truncate">{resultado.display_name}</p>
            </button>
          ))}
        </div>
      )}

      {locais.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Lugares guardados</p>
          {locais.map((local) => (
            <div
              key={local.id}
              className="rounded-xl border border-slate-700 bg-slate-900/50 p-2.5"
            >
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-100 truncate">{local.nome}</p>
                  <p className="text-[10px] text-slate-400 truncate">{local.endereco}</p>
                </div>
                {local.criado_por === userId && (
                  <button
                    type="button"
                    onClick={() => void removerLocal(local.id)}
                    aria-label={`Remover ${local.nome}`}
                    className="p-1.5 text-slate-400 hover:text-red-300"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => abrirNoGoogleMaps(local)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-cyan-500/15 px-2 py-1.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Navigation size={12} /> Ir pelo Google Maps
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/50 p-3">
        {cidadeAtiva.link_maps && (
          <a
            href={cidadeAtiva.link_maps}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-600"
          >
            <ExternalLink size={14} /> {cidadeAtiva.link_maps_titulo || `Lugares salvos — ${cidadeAtiva.nome_cidade}`}
          </a>
        )}
        {podeEditarLink && (
          <button
            type="button"
            onClick={() => setEstadoEditorLink((estado) => ({
              cidadeId: cidadeAtiva.id,
              aberto: estado.cidadeId === cidadeAtiva.id
                ? !estado.aberto
                : !cidadeAtiva.link_maps,
            }))}
            aria-expanded={linkEditorAberto}
            className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-200"
          >
            {cidadeAtiva.link_maps ? 'Editar link da lista' : 'Adicionar link da lista'}
            <ChevronDown size={16} className={`transition-transform ${linkEditorAberto ? 'rotate-180' : ''}`} />
          </button>
        )}
        {linkEditorAberto && (
          <>
            <label htmlFor={`saved-places-title-${cidadeAtiva.id}`} className="mt-2 block text-[10px] text-slate-400">
              Título da lista
            </label>
            <input
              id={`saved-places-title-${cidadeAtiva.id}`}
              type="text"
              maxLength={80}
              value={cidadeAtiva.link_maps_titulo ?? ''}
              disabled={!podeEditarLink || salvandoLink}
              onChange={(event) => onLinkChange(event.target.value, 'link_maps_titulo')}
              placeholder={`Ex.: Roteiro de ${cidadeAtiva.nome_cidade}`}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-xs text-slate-100 placeholder:text-slate-500 disabled:opacity-70"
            />
            <label htmlFor={`saved-places-link-${cidadeAtiva.id}`} className="mt-2 block text-[10px] text-slate-400">
              Cole o link compartilhado da lista do Google Maps.
            </label>
            <input
              id={`saved-places-link-${cidadeAtiva.id}`}
              type="url"
              value={cidadeAtiva.link_maps ?? ''}
              disabled={!podeEditarLink || salvandoLink}
              onChange={(event) => onLinkChange(event.target.value)}
              placeholder="https://maps.app.goo.gl/..."
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-xs text-slate-100 placeholder:text-slate-500 disabled:opacity-70"
            />
            {podeEditarLink && (
              <button
                type="button"
                onClick={async () => {
                  const salvo = await onSalvarLink();
                  if (salvo) {
                    setEstadoEditorLink({ cidadeId: cidadeAtiva.id, aberto: false });
                  }
                }}
                disabled={salvandoLink}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                {salvandoLink ? <Loader2 size={14} className="animate-spin" /> : null}
                {salvandoLink ? 'Salvando link...' : 'Salvar link'}
              </button>
            )}
          </>
        )}
        {erroLink && <p className="mt-2 text-[11px] text-red-300">{erroLink}</p>}
        {linkSalvo && <p className="mt-2 text-center text-[11px] text-teal-300">Link salvo.</p>}
      </div>
    </section>
  );
}