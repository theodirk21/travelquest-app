import { useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, Crosshair, ImagePlus, Loader2, MapPin, RefreshCw, Volume2 } from 'lucide-react';
import { gerarDesafioIA } from '../lib/deepseek';
import { supabase } from '../lib/supabase';
import { falarTexto } from '../lib/tts';

const CUSTO_TROCA = 15;

function gerarIdArquivo() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const valores = crypto.getRandomValues(new Uint32Array(4));
    return Array.from(valores, (valor) => valor.toString(36)).join('');
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function DesafioCard({
  cidadeAtiva,
  user,
  viagemId,
  participantesRanking,
  onDesafioConcluido,
}) {
  const [desafio, setDesafio] = useState(null);
  const [foto, setFoto] = useState(null);
  const [localizacao, setLocalizacao] = useState(null);
  const [obtendoLocalizacao, setObtendoLocalizacao] = useState(false);
  const [loading, setLoading] = useState(false);
  const [restaurando, setRestaurando] = useState(true);
  const [erroRestauracao, setErroRestauracao] = useState(false);
  const [erro, setErro] = useState('');
  const cameraInputRef = useRef(null);
  const galeriaInputRef = useRef(null);

  const pontosViagem = participantesRanking.find((item) => item.perfil_id === user.id)?.pontos_totais ?? null;

  const selecionarFoto = (event) => {
    const ficheiro = event.target.files?.[0] || null;

    if (ficheiro && !ficheiro.type.startsWith('image/')) {
      setFoto(null);
      setErro('Escolha um arquivo de imagem válido.');
      event.target.value = '';
      return;
    }

    if (ficheiro && ficheiro.size > 8 * 1024 * 1024) {
      setFoto(null);
      setErro('Escolha uma imagem de até 8 MB.');
      event.target.value = '';
      return;
    }

    setErro('');
    setFoto(ficheiro);
    setLocalizacao(null);
  };

  const obterLocalizacao = () => {
    if (!navigator.geolocation) {
      setErro('Este navegador não suporta geolocalização.');
      return;
    }

    if (!window.isSecureContext) {
      setErro('A localização exige HTTPS. No celular, abra o app por uma URL segura para usar o GPS.');
      return;
    }

    setObtendoLocalizacao(true);
    setErro('');

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocalizacao({ latitude: coords.latitude, longitude: coords.longitude });
        setObtendoLocalizacao(false);
      },
      (error) => {
        const mensagens = {
          [error.PERMISSION_DENIED]: 'Permissão de localização negada. Autorize o GPS nas configurações do navegador.',
          [error.POSITION_UNAVAILABLE]: 'A localização não está disponível agora. Você pode continuar sem GPS.',
          [error.TIMEOUT]: 'A localização demorou demais. Você pode tentar novamente ou continuar sem GPS.',
        };
        setErro(mensagens[error.code] || 'Não foi possível obter a localização. Pode continuar sem GPS.');
        setObtendoLocalizacao(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const gerarDadosDesafio = async (persistir = true) => {
    return gerarDesafioIA(viagemId, cidadeAtiva.id, persistir);
  };

  const restaurarMissao = async () => {
    setRestaurando(true);
    setErro('');

    try {
      const { data, error: restoreError } = await supabase.rpc('missao_ativa', {
        p_cidade_id: cidadeAtiva.id,
      });

      if (restoreError) throw restoreError;
      setDesafio(data);
      setErroRestauracao(false);
    } catch (err) {
      console.error('Erro ao recuperar missão ativa:', err);
      setErro('Não foi possível recuperar sua missão. Tente novamente.');
      setErroRestauracao(true);
    } finally {
      setRestaurando(false);
    }
  };

  useEffect(() => {
    let ativo = true;

    async function carregarMissaoAtiva() {
      setRestaurando(true);
      setDesafio(null);
      setFoto(null);
      setLocalizacao(null);
      setErro('');

      try {
        const { data, error: restoreError } = await supabase.rpc('missao_ativa', {
          p_cidade_id: cidadeAtiva.id,
        });

        if (restoreError) throw restoreError;
        if (ativo) {
          setDesafio(data);
          setErroRestauracao(false);
        }
      } catch (err) {
        console.error('Erro ao recuperar missão ativa:', err);
        if (ativo) {
          setErro('Não foi possível recuperar sua missão. Tente novamente.');
          setErroRestauracao(true);
        }
      } finally {
        if (ativo) setRestaurando(false);
      }
    }

    void carregarMissaoAtiva();
    return () => {
      ativo = false;
    };
  }, [cidadeAtiva.id, user.id]);

  const iniciarDesafio = async () => {
    setLoading(true);
    setErro('');

    try {
      const novoDesafio = await gerarDadosDesafio();
      setDesafio(novoDesafio);
    } catch (err) {
      console.error('Erro ao gerar desafio:', err);
      setErro(err.message || 'Não foi possível criar uma missão agora.');
    } finally {
      setLoading(false);
    }
  };

  const trocarDesafio = async () => {
    if (pontosViagem === null) {
      setErro('Aguarde o carregamento dos pontos da viagem e tente novamente.');
      return;
    }

    if (pontosViagem < CUSTO_TROCA) {
      setErro(`São necessários ${CUSTO_TROCA} pontos para trocar esta missão.`);
      return;
    }

    setLoading(true);
    setErro('');

    try {
      const dadosDesafio = await gerarDadosDesafio(false);
      const { data, error } = await supabase.rpc('trocar_missao', {
        p_viagem_id: viagemId,
        p_cidade_id: cidadeAtiva.id,
        p_categoria: dadosDesafio.categoria,
        p_pontos: dadosDesafio.pontos || 30,
        p_titulo: dadosDesafio.titulo,
        p_descricao_missao: dadosDesafio.descricao_missao,
        p_frase_idioma_original: dadosDesafio.frase_idioma_original || null,
        p_traducao_portuguese: dadosDesafio.traducao_portuguese || null,
        p_dica_pronuncia: dadosDesafio.dica_pronuncia || null,
      });

      if (error) throw error;
      if (!data?.desafio) throw new Error('O servidor não retornou a nova missão.');
      setDesafio(data.desafio);
      onDesafioConcluido?.();
    } catch (err) {
      console.error('Erro ao trocar desafio:', err);
      setErro(err.message || 'Não foi possível trocar a missão.');
    } finally {
      setLoading(false);
    }
  };

  const concluirDesafio = async () => {
    if (!desafio) return;
    if (desafio.categoria === 'FOTOGRAFICO' && !foto) {
      setErro('Adicione uma foto para concluir esta missão fotográfica.');
      return;
    }

    setLoading(true);
    setErro('');
    let fotoPath;
    let registroId;

    try {
      if (foto) {
        const extensao = foto.name.split('.').pop()?.toLowerCase() || 'jpg';
        fotoPath = `${viagemId}/${user.id}/${gerarIdArquivo()}.${extensao}`;

        const { error: uploadError } = await supabase.storage
          .from('fotos-viagem')
          .upload(fotoPath, foto, { contentType: foto.type, upsert: false });

        if (uploadError) throw uploadError;
      }

      const { data: registro, error: diarioError } = await supabase
        .from('diario_registros')
        .insert({
          viagem_id: viagemId,
          cidade_id: cidadeAtiva.id,
          desafio_id: desafio.id,
          perfil_id: user.id,
          tipo: 'missao',
          conteudo: `Missão concluída: ${desafio.titulo}`,
          foto_path: fotoPath ?? null,
          latitude: localizacao?.latitude ?? null,
          longitude: localizacao?.longitude ?? null,
        })
        .select('id')
        .single();

      if (diarioError) throw diarioError;
      registroId = registro.id;

      const { error: conclusaoError } = await supabase
        .rpc('concluir_desafio', { p_desafio_id: desafio.id });

      if (conclusaoError) throw conclusaoError;

      setDesafio(null);
      setFoto(null);
      setLocalizacao(null);
      onDesafioConcluido?.();
    } catch (err) {
      console.error('Erro ao concluir desafio:', err);
      if (registroId) {
        await supabase.from('diario_registros').delete().eq('id', registroId);
      }
      if (fotoPath) {
        await supabase.storage.from('fotos-viagem').remove([fotoPath]);
      }
      setErro(err.message || 'Não foi possível concluir a missão.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-slate-800/70 border border-slate-700 rounded-2xl p-4">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-cyan-400">Missão da etapa</p>
          <h2 className="font-bold text-slate-100 mt-1">Desafio em {cidadeAtiva.nome_cidade}</h2>
        </div>
        <span className="text-[10px] font-bold bg-amber-400/15 text-amber-300 px-2 py-1 rounded-full">
          {pontosViagem === null ? '...' : `${pontosViagem} pts`}
        </span>
      </div>
      <p className="mb-4 -mt-2 text-[10px] text-slate-400">
        Pontos disponíveis nesta viagem
      </p>

      {erro && (
        <div className="mb-4 p-3 bg-red-500/20 border border-red-500/40 text-red-200 rounded-xl text-xs">
          {erro}
        </div>
      )}

      {restaurando ? (
        <div className="py-6 text-center text-xs text-slate-400">
          <Loader2 size={18} className="animate-spin mx-auto mb-2 text-cyan-400" />
          Recuperando sua missão...
        </div>
      ) : !desafio ? (
        <div className="text-center py-4">
          <Award className="mx-auto text-cyan-300 mb-3" size={36} />
          <p className="text-xs text-slate-400 mb-4">
            {erroRestauracao
              ? 'Não foi possível verificar se você já tem uma missão ativa.'
              : 'Gere uma missão baseada no idioma e no estilo escolhidos para esta cidade.'}
          </p>
          <button
            type="button"
            onClick={erroRestauracao ? restaurarMissao : iniciarDesafio}
            disabled={loading}
            className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold py-3 rounded-xl text-xs transition-colors flex items-center justify-center gap-2"
          >
            {loading || restaurando ? <Loader2 size={16} className="animate-spin" /> : <Award size={16} />}
            {erroRestauracao ? 'Tentar recuperar missão' : loading ? 'Gerando missão...' : 'Gerar missão'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold bg-teal-500/20 text-teal-300 px-2 py-1 rounded-full">
              {desafio.categoria}
            </span>
            <span className="text-xs font-extrabold text-amber-300">+{desafio.pontos} pts</span>
          </div>

          <div>
            <h3 className="font-bold text-slate-100">{desafio.titulo}</h3>
            <p className="text-xs leading-relaxed text-slate-300 mt-2">{desafio.descricao_missao}</p>
          </div>

          {desafio.frase_idioma_original && (
            <div className="bg-cyan-500/10 border border-cyan-400/20 p-3 rounded-xl">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-cyan-100">“{desafio.frase_idioma_original}”</p>
                <button
                  type="button"
                  onClick={() => falarTexto(desafio.frase_idioma_original, cidadeAtiva.codigo_voz)}
                  className="shrink-0 p-2 bg-cyan-500 text-slate-950 rounded-full hover:bg-cyan-400 transition-colors"
                  aria-label="Ouvir pronúncia"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              {desafio.traducao_portuguese && (
                <p className="text-xs text-cyan-200/80 mt-2">Tradução: {desafio.traducao_portuguese}</p>
              )}
              {desafio.dica_pronuncia && (
                <p className="text-xs text-cyan-300 mt-1">Dica: {desafio.dica_pronuncia}</p>
              )}
            </div>
          )}

          <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-3">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <ImagePlus size={15} className="text-cyan-300" />
              {desafio.categoria === 'FOTOGRAFICO' ? 'Foto da missão (obrigatória)' : 'Adicionar foto ao diário (opcional)'}
            </label>
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={selecionarFoto} className="hidden" />
            <input ref={galeriaInputRef} type="file" accept="image/*" onChange={selecionarFoto} className="hidden" />
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 font-semibold py-2 rounded-lg text-xs transition-colors"
              >
                Tirar foto
              </button>
              <button
                type="button"
                onClick={() => galeriaInputRef.current?.click()}
                className="bg-slate-700 hover:bg-slate-600 text-slate-100 font-semibold py-2 rounded-lg text-xs transition-colors"
              >
                Escolher da galeria
              </button>
            </div>
            {foto && <p className="text-[11px] text-teal-300 mt-2 truncate">Selecionada: {foto.name}</p>}
            {foto && (
              <div className="mt-3 pt-3 border-t border-slate-700">
                <button
                  type="button"
                  onClick={obterLocalizacao}
                  disabled={obtendoLocalizacao}
                  className="text-xs text-cyan-300 hover:text-cyan-200 disabled:opacity-60 font-semibold flex items-center gap-1.5"
                >
                  {obtendoLocalizacao ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
                  {obtendoLocalizacao ? 'Obtendo localização...' : localizacao ? 'Localização adicionada' : 'Adicionar localização ao diário'}
                </button>
                {localizacao && (
                  <p className="text-[10px] text-teal-300 mt-1 flex items-center gap-1">
                    <MapPin size={12} /> Guardada apenas para os membros desta viagem
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={trocarDesafio}
              disabled={loading || pontosViagem === null || pontosViagem < CUSTO_TROCA}
              className="bg-slate-700 hover:bg-slate-600 disabled:opacity-60 text-slate-100 font-semibold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1"
            >
              <RefreshCw size={14} /> Trocar (-{CUSTO_TROCA})
            </button>
            <button
              type="button"
              onClick={concluirDesafio}
              disabled={loading}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1"
            >
              <CheckCircle2 size={14} /> Concluir
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
