import { useEffect, useState } from 'react';
import { BookOpen, Camera, ChevronRight, Loader2, MapPin, RefreshCw, Trash2, X } from 'lucide-react';
import MapaRecordacoes from './MapaRecordacoes';
import { supabase } from '../lib/supabase';

async function buscarRegistosDiario(viagemId) {
  const { data, error } = await supabase
    .from('diario_registros')
    .select(`
      id,
      perfil_id,
      conteudo,
      foto_path,
      latitude,
      longitude,
      tipo,
      created_at,
      cidades_roteiro (nome_cidade)
    `)
    .eq('viagem_id', viagemId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return Promise.all((data ?? []).map(async (registo) => {
    if (!registo.foto_path) return { ...registo, fotoUrl: null };

    const { data: urlData, error: urlError } = await supabase.storage
      .from('fotos-viagem')
      .createSignedUrl(registo.foto_path, 60 * 60);

    if (urlError) throw urlError;
    return { ...registo, fotoUrl: urlData.signedUrl };
  }));
}

export default function DiarioViagem({ viagemId, userId, refreshKey }) {
  const [registos, setRegistos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [fotoAberta, setFotoAberta] = useState(null);
  const [registosExpandidos, setRegistosExpandidos] = useState(() => new Set());
  const [fotoRemovendoId, setFotoRemovendoId] = useState(null);

  const removerFoto = async (registo) => {
    if (registo.perfil_id !== userId || !registo.foto_path) return;
    if (!window.confirm('Remover esta foto? O registro do diário será mantido.')) return;

    setFotoRemovendoId(registo.id);
    setErro('');

    try {
      const { error: storageError } = await supabase.storage
        .from('fotos-viagem')
        .remove([registo.foto_path]);
      if (storageError) throw storageError;

      const { error: updateError } = await supabase
        .from('diario_registros')
        .update({ foto_path: null })
        .eq('id', registo.id)
        .eq('perfil_id', userId)
        .select('id')
        .single();
      if (updateError) throw updateError;

      setRegistos((atuais) => atuais.map((atual) => (
        atual.id === registo.id
          ? { ...atual, foto_path: null, fotoUrl: null }
          : atual
      )));
      setFotoAberta(null);
    } catch (error) {
      console.error('Erro ao remover foto do diário:', error);
      setErro('Não foi possível remover a foto. Tente novamente.');
    } finally {
      setFotoRemovendoId(null);
    }
  };

  const carregarDiario = async () => {
    try {
      const registosComFotos = await buscarRegistosDiario(viagemId);

      setErro('');
      setRegistos(registosComFotos);
    } catch (err) {
      console.error('Erro ao carregar diário da viagem:', err);
      setErro('Não foi possível carregar o diário da expedição.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ativo = true;

    async function carregarDadosIniciais() {
      try {
        const registosComFotos = await buscarRegistosDiario(viagemId);

        if (!ativo) return;
        setErro('');
        setRegistos(registosComFotos);
      } catch (err) {
        console.error('Erro ao carregar diário da viagem:', err);
        if (ativo) setErro('Não foi possível carregar o diário da expedição.');
      } finally {
        if (ativo) setLoading(false);
      }
    }

    void carregarDadosIniciais();

    return () => {
      ativo = false;
    };
  }, [viagemId, refreshKey]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
          <BookOpen size={16} /> Diário de Bordo
        </h2>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void carregarDiario();
          }}
          disabled={loading}
          className="p-1.5 text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-colors disabled:opacity-50"
          aria-label="Atualizar diário"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {erro && (
        <div className="p-3 bg-red-500/20 border border-red-500/40 text-red-200 rounded-xl text-xs">
          {erro}
        </div>
      )}

      {loading ? (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl py-8 text-center text-xs text-slate-400">
          <Loader2 size={18} className="animate-spin mx-auto mb-2 text-cyan-400" />
          A carregar recordações...
        </div>
      ) : registos.length === 0 ? (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-5 text-center">
          <Camera size={28} className="mx-auto text-slate-500 mb-2" />
          <p className="text-xs font-semibold text-slate-300">O diário ainda está vazio.</p>
          <p className="text-[11px] text-slate-500 mt-1">Conclua uma missão com foto para guardar a primeira recordação.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <MapaRecordacoes registos={registos} />
          <div className="space-y-3">
            {registos.map((registo) => {
              const expandido = registosExpandidos.has(registo.id);

              return (
                <article key={registo.id} className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setRegistosExpandidos((atuais) => {
                    const novos = new Set(atuais);
                    if (novos.has(registo.id)) novos.delete(registo.id);
                    else novos.add(registo.id);
                    return novos;
                  })}
                  aria-expanded={expandido}
                  className="flex w-full items-center gap-3 p-3 text-left hover:bg-slate-700/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-cyan-400"
                >
                  <ChevronRight
                    size={17}
                    className={`shrink-0 text-cyan-300 transition-transform ${expandido ? 'rotate-90' : ''}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] uppercase tracking-wide font-bold text-teal-300">
                      {registo.tipo === 'ocr' ? 'Texto traduzido' : 'Missão concluída'}
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-slate-300">
                        {registo.cidades_roteiro?.nome_cidade || registo.conteudo || 'Registro da viagem'}
                      </span>
                      <time className="shrink-0 text-[10px] text-slate-500">
                        {new Intl.DateTimeFormat('pt-BR', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        }).format(new Date(registo.created_at))}
                      </time>
                    </span>
                  </span>
                </button>
                {expandido && (
                  <div className="border-t border-slate-700 p-3">
                    {registo.conteudo && <p className="text-xs text-slate-200">{registo.conteudo}</p>}
                    {registo.cidades_roteiro?.nome_cidade && (
                      <p className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
                        <MapPin size={12} className="text-cyan-400" /> {registo.cidades_roteiro.nome_cidade}
                      </p>
                    )}
                    {registo.fotoUrl && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => setFotoAberta({
                            url: registo.fotoUrl,
                            descricao: registo.conteudo || 'Foto do diário de viagem',
                          })}
                          className="block max-h-48 max-w-full overflow-hidden rounded-xl border border-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                          aria-label="Abrir foto do diário"
                        >
                          <img
                            src={registo.fotoUrl}
                            alt=""
                            className="max-h-48 max-w-full object-contain"
                          />
                        </button>
                        {registo.perfil_id === userId && (
                          <button
                            type="button"
                            onClick={() => void removerFoto(registo)}
                            disabled={fotoRemovendoId === registo.id}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-200 hover:bg-red-500/20 disabled:opacity-50"
                          >
                            {fotoRemovendoId === registo.id
                              ? <Loader2 size={13} className="animate-spin" />
                              : <Trash2 size={13} />}
                            Remover minha foto
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {fotoAberta && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setFotoAberta(null)}
          role="presentation"
        >
          <div
            className="relative max-h-full max-w-full"
            role="dialog"
            aria-modal="true"
            aria-label={fotoAberta.descricao}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFotoAberta(null)}
              className="absolute -right-3 -top-3 z-10 rounded-full bg-slate-800 p-2 text-slate-100 hover:bg-slate-700"
              aria-label="Fechar foto"
            >
              <X size={20} />
            </button>
            <img
              src={fotoAberta.url}
              alt={fotoAberta.descricao}
              className="max-h-[85vh] max-w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
