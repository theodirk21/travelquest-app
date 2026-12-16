import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Compass,
  Flag,
  Globe2,
  Loader2,
  LockKeyhole,
  MailPlus,
  MapPin,
  RefreshCw,
  Route,
  Save,
  Settings2,
  Trophy,
  Users,
} from 'lucide-react';
import DesafioCard from './DesafioCard';
import DiarioViagem from './DiarioViagem';
import RankingViagem from './RankingViagem';
import ScannerOCR from './ScannerOCR';
import ConversorMoeda from './ConversorMoeda';
import MapaViagem from './MapaViagem';
import { supabase } from '../lib/supabase';
import { formatarDatasViagem, viagemEstaEncerrada } from '../lib/viagens';

export default function DetalhesViagem({ viagem, user, onVoltar }) {
  const [cidades, setCidades] = useState([]);
  const [membros, setMembros] = useState([]);
  const [participantesRanking, setParticipantesRanking] = useState([]);
  const [cidadeAtivaId, setCidadeAtivaId] = useState(null);
  const [diarioAtualizacao, setDiarioAtualizacao] = useState(0);
  const [rankingAtualizacao, setRankingAtualizacao] = useState(0);
  const [configuracoesAbertas, setConfiguracoesAbertas] = useState(false);
  const [configuracaoSalvandoId, setConfiguracaoSalvandoId] = useState(null);
  const [configuracaoSalvaId, setConfiguracaoSalvaId] = useState(null);
  const [erroConfiguracao, setErroConfiguracao] = useState('');
  const [dataInicio, setDataInicio] = useState(viagem.data_inicio ?? '');
  const [dataFim, setDataFim] = useState(viagem.data_fim ?? '');
  const [dataInicioSalva, setDataInicioSalva] = useState(viagem.data_inicio ?? '');
  const [dataFimSalva, setDataFimSalva] = useState(viagem.data_fim ?? '');
  const [salvandoDatas, setSalvandoDatas] = useState(false);
  const [datasSalvas, setDatasSalvas] = useState(false);
  const [erroDatas, setErroDatas] = useState('');
  const [emailNovoParticipante, setEmailNovoParticipante] = useState('');
  const [adicionandoParticipante, setAdicionandoParticipante] = useState(false);
  const [participanteAdicionado, setParticipanteAdicionado] = useState(false);
  const [erroParticipante, setErroParticipante] = useState('');
  const [finalizadaEm, setFinalizadaEm] = useState(viagem.finalizada_em ?? null);
  const [finalizandoViagem, setFinalizandoViagem] = useState(false);
  const [erroFinalizacao, setErroFinalizacao] = useState('');
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const carregarDetalhes = async () => {
    try {
      const [cidadesResult, membrosResult] = await Promise.all([
        supabase
          .from('cidades_roteiro')
          .select('id, nome_cidade, idioma_local, estilo_desafio, codigo_voz, ordem_roteiro, link_maps, link_maps_titulo')
          .eq('viagem_id', viagem.id)
          .order('ordem_roteiro', { ascending: true }),
        supabase
          .from('viagem_membros')
          .select('user_id, papel, perfis(id, email, nome, pontos_totais)')
          .eq('viagem_id', viagem.id),
      ]);

      if (cidadesResult.error) throw cidadesResult.error;
      if (membrosResult.error) throw membrosResult.error;

      setErro('');
      setCidades(cidadesResult.data ?? []);
      setMembros(membrosResult.data ?? []);
      setCidadeAtivaId((atual) => atual ?? cidadesResult.data?.[0]?.id ?? null);
    } catch (err) {
      console.error('Erro ao carregar detalhes da viagem:', err);
      setErro('Não foi possível carregar os detalhes desta expedição.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ativo = true;

    async function carregarDadosIniciais() {
      try {
        const [cidadesResult, membrosResult] = await Promise.all([
          supabase
            .from('cidades_roteiro')
            .select('id, nome_cidade, idioma_local, estilo_desafio, codigo_voz, ordem_roteiro, link_maps, link_maps_titulo')
            .eq('viagem_id', viagem.id)
            .order('ordem_roteiro', { ascending: true }),
          supabase
            .from('viagem_membros')
            .select('user_id, papel, perfis(id, email, nome, pontos_totais)')
            .eq('viagem_id', viagem.id),
        ]);

        if (cidadesResult.error) throw cidadesResult.error;
        if (membrosResult.error) throw membrosResult.error;
        if (!ativo) return;

        setErro('');
        setCidades(cidadesResult.data ?? []);
        setMembros(membrosResult.data ?? []);
        setCidadeAtivaId(cidadesResult.data?.[0]?.id ?? null);
      } catch (err) {
        console.error('Erro ao carregar detalhes da viagem:', err);
        if (ativo) setErro('Não foi possível carregar os detalhes desta expedição.');
      } finally {
        if (ativo) setLoading(false);
      }
    }

    void carregarDadosIniciais();

    return () => {
      ativo = false;
    };
  }, [viagem.id]);

  const cidadeAtiva = cidades.find((cidade) => cidade.id === cidadeAtivaId);
  const atualizarParticipantesRanking = useCallback((participantes) => {
    setParticipantesRanking(participantes);
  }, []);
  const utilizadorEhDono = membros.some(
    (membro) => membro.user_id === user.id && membro.papel === 'dono',
  );
  const viagemEncerrada = viagemEstaEncerrada(
    { ...viagem, data_inicio: dataInicioSalva, data_fim: dataFimSalva, finalizada_em: finalizadaEm },
    agora,
  );

  const salvarDatas = async (event) => {
    event.preventDefault();
    setSalvandoDatas(true);
    setErroDatas('');
    setDatasSalvas(false);

    try {
      if (!dataInicio || !dataFim) {
        throw new Error('Informe as datas de partida e retorno.');
      }
      if (dataFim < dataInicio) {
        throw new Error('A data de retorno não pode ser anterior à data de partida.');
      }

      const { data, error } = await supabase
        .from('viagens')
        .update({ data_inicio: dataInicio, data_fim: dataFim })
        .eq('id', viagem.id)
        .select('data_inicio, data_fim')
        .single();

      if (error) throw error;
      setDataInicio(data.data_inicio);
      setDataFim(data.data_fim);
      setDataInicioSalva(data.data_inicio);
      setDataFimSalva(data.data_fim);
      setDatasSalvas(true);
      setRankingAtualizacao((atual) => atual + 1);
    } catch (err) {
      console.error('Erro ao atualizar datas da expedição:', err);
      setErroDatas(err.message || 'Não foi possível atualizar as datas.');
    } finally {
      setSalvandoDatas(false);
    }
  };

  const adicionarParticipante = async (event) => {
    event.preventDefault();
    setAdicionandoParticipante(true);
    setErroParticipante('');
    setParticipanteAdicionado(false);

    try {
      const email = emailNovoParticipante.trim();
      if (!email) throw new Error('Informe o e-mail da pessoa que deseja adicionar.');

      const { data: perfis, error: buscaError } = await supabase.rpc(
        'buscar_perfil_por_email',
        { p_email: email },
      );
      if (buscaError) throw buscaError;

      const perfil = perfis?.[0];
      if (!perfil) {
        throw new Error('Não encontramos essa conta. A pessoa precisa se cadastrar no TravelQuest primeiro.');
      }
      if (membros.some((membro) => membro.user_id === perfil.id)) {
        throw new Error('Essa pessoa já participa desta expedição.');
      }

      const { error: insertError } = await supabase
        .from('viagem_membros')
        .insert({
          viagem_id: viagem.id,
          user_id: perfil.id,
          papel: 'colaborador',
        });
      if (insertError) throw insertError;

      setMembros((atuais) => [
        ...atuais,
        { user_id: perfil.id, papel: 'colaborador', perfis: perfil },
      ]);
      setEmailNovoParticipante('');
      setParticipanteAdicionado(true);
    } catch (err) {
      console.error('Erro ao adicionar participante à expedição:', err);
      setErroParticipante(err.message || 'Não foi possível adicionar esta pessoa.');
    } finally {
      setAdicionandoParticipante(false);
    }
  };

  const finalizarViagem = async () => {
    if (!window.confirm('Finalizar esta expedição agora? O ranking será encerrado e ninguém poderá ganhar ou gastar mais pontos.')) {
      return;
    }

    setFinalizandoViagem(true);
    setErroFinalizacao('');

    try {
      const { data, error } = await supabase.rpc('finalizar_viagem', {
        p_viagem_id: viagem.id,
      });
      if (error) throw error;

      setFinalizadaEm(data || new Date().toISOString());
      setRankingAtualizacao((atual) => atual + 1);
    } catch (err) {
      console.error('Erro ao finalizar expedição:', err);
      setErroFinalizacao(err.message || 'Não foi possível finalizar esta expedição.');
    } finally {
      setFinalizandoViagem(false);
    }
  };

  const atualizarConfiguracaoCidade = (cidadeId, campo, valor) => {
    setConfiguracaoSalvaId(null);
    setCidades((atuais) => atuais.map((cidade) => (
      cidade.id === cidadeId ? { ...cidade, [campo]: valor } : cidade
    )));
  };

  const salvarConfiguracaoCidade = async (cidade) => {
    setConfiguracaoSalvandoId(cidade.id);
    setErroConfiguracao('');

    try {
      const linkMaps = cidade.link_maps?.trim() || null;
      if (linkMaps && new URL(linkMaps).protocol !== 'https:') {
        throw new Error('O link do mapa precisa começar com https://.');
      }

      const { data, error } = await supabase.rpc('atualizar_configuracao_cidade', {
        p_cidade_id: cidade.id,
        p_idioma_local: cidade.idioma_local,
        p_estilo_desafio: cidade.estilo_desafio,
        p_link_maps: linkMaps,
        p_link_maps_titulo: cidade.link_maps_titulo?.trim() || null,
      });

      if (error) throw error;
      const configuracaoSalva = data?.[0];
      if (!configuracaoSalva) throw new Error('O Supabase não confirmou a atualização.');

      setCidades((atuais) => atuais.map((atual) => (
        atual.id === cidade.id ? { ...atual, ...configuracaoSalva } : atual
      )));
      setConfiguracaoSalvaId(cidade.id);
      if (cidade.id === cidadeAtivaId) {
        setRankingAtualizacao((atual) => atual + 1);
      }
      return true;
    } catch (err) {
      console.error('Erro ao atualizar configuração da cidade:', err);
      setErroConfiguracao(err.message || 'Não foi possível salvar as configurações.');
      return false;
    } finally {
      setConfiguracaoSalvandoId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto bg-slate-900 text-slate-100 min-h-screen p-5 md:p-9 rounded-[2rem] shadow-2xl border border-slate-800">
      <header className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={onVoltar}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-300 transition-colors"
        >
          <ArrowLeft size={16} /> Minhas viagens
        </button>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void carregarDetalhes();
          }}
          disabled={loading}
          aria-label="Atualizar detalhes da viagem"
          className="p-2 text-cyan-400 hover:bg-cyan-500/10 rounded-xl transition-colors disabled:opacity-50"
        >
          <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
        </button>
      </header>

      <section className="bg-gradient-to-r from-cyan-600 to-teal-700 p-5 rounded-2xl shadow-lg mb-6">
        <p className="text-[10px] uppercase tracking-widest text-cyan-100 mb-1">Expedição colaborativa</p>
        <h1 className="text-2xl font-black text-slate-100">{viagem.titulo}</h1>
        <p className="mt-2 text-xs text-cyan-100 flex items-center gap-1.5">
          <Globe2 size={14} /> {viagem.pais_principal}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs text-cyan-100">
            <CalendarDays size={14} /> {formatarDatasViagem(dataInicio, dataFim)}
          </p>
          {viagemEncerrada ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1.5 text-[10px] font-bold text-emerald-100">
              <Trophy size={13} /> Ranking finalizado
            </span>
          ) : utilizadorEhDono && (
            <button
              type="button"
              onClick={() => void finalizarViagem()}
              disabled={finalizandoViagem}
              aria-label={finalizandoViagem ? 'Finalizando jogo' : 'Finalizar jogo'}
              title={finalizandoViagem ? 'Finalizando jogo' : 'Finalizar jogo'}
              className="finalizar-viagem-button inline-flex items-center gap-0.5 rounded border border-red-500 px-0.5 py-px text-[11px] font-semibold leading-none text-red-400 hover:border-red-400 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-60"
            >
              {finalizandoViagem
                ? <Loader2 size={8} className="animate-spin" />
                : <LockKeyhole size={8} />}
              <span>{finalizandoViagem ? 'Finalizando' : 'Finalizar jogo'}</span>
            </button>
          )}
        </div>
      </section>

      {erroFinalizacao && (
        <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/15 p-3 text-xs text-red-200">
          {erroFinalizacao}
        </div>
      )}

      {viagemEncerrada && (
        <section className="mb-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-emerald-100">
            <Trophy size={17} /> Expedição finalizada
          </p>
          <p className="mt-1 text-xs leading-relaxed text-emerald-100/75">
            O ranking mostra o resultado final. As missões e alterações de pontuação estão encerradas.
          </p>
        </section>
      )}

      <section className="mb-5 overflow-hidden rounded-2xl border border-slate-700 bg-slate-800/70">
        <button
          type="button"
          onClick={() => setConfiguracoesAbertas((abertas) => !abertas)}
          aria-expanded={configuracoesAbertas}
          className="flex w-full items-center gap-3 p-4 text-left hover:bg-slate-700/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-cyan-400"
        >
          <Settings2 size={18} className="shrink-0 text-cyan-300" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold text-slate-100">Configurações da viagem</span>
            <span className="mt-1 block text-[11px] text-slate-400">
              {cidades.length} {cidades.length === 1 ? 'cidade' : 'cidades'} · {membros.length} participantes
            </span>
          </span>
          <ChevronDown
            size={18}
            className={`shrink-0 text-slate-400 transition-transform ${configuracoesAbertas ? 'rotate-180' : ''}`}
          />
        </button>
        {configuracoesAbertas && (
          <div className="space-y-2 border-t border-slate-700 p-3">
            <p className="px-1 text-[11px] text-slate-400">
              {utilizadorEhDono
                ? 'Edite as datas e o roteiro, ou adicione participantes à expedição.'
                : 'Você pode consultar as datas e o roteiro. Apenas o organizador pode alterá-los ou adicionar pessoas.'}
            </p>
            {erroConfiguracao && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/15 p-3 text-xs text-red-200">
                {erroConfiguracao}
              </p>
            )}
            <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Datas da viagem</p>
                <span className="text-[10px] text-slate-500">
                  {utilizadorEhDono ? 'Editável pelo organizador' : 'Somente consulta'}
                </span>
              </div>
              <form onSubmit={salvarDatas} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-[10px] text-slate-400">
                    Partida
                    <input
                      type="date"
                      required
                      value={dataInicio}
                      disabled={!utilizadorEhDono || viagemEncerrada || salvandoDatas}
                      onChange={(event) => {
                        setDataInicio(event.target.value);
                        setDatasSalvas(false);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-xs text-slate-200 disabled:opacity-60"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Retorno
                    <input
                      type="date"
                      required
                      min={dataInicio || undefined}
                      value={dataFim}
                      disabled={!utilizadorEhDono || viagemEncerrada || salvandoDatas}
                      onChange={(event) => {
                        setDataFim(event.target.value);
                        setDatasSalvas(false);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-xs text-slate-200 disabled:opacity-60"
                    />
                  </label>
                </div>
                {erroDatas && (
                  <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-200">{erroDatas}</p>
                )}
                {utilizadorEhDono && !viagemEncerrada && (
                  <button
                    type="submit"
                    disabled={salvandoDatas}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                  >
                    {salvandoDatas ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    {salvandoDatas ? 'Salvando datas...' : 'Salvar datas'}
                  </button>
                )}
                {datasSalvas && (
                  <p className="text-center text-[11px] text-teal-300">Datas atualizadas.</p>
                )}
              </form>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Adicionar participante</p>
                {!utilizadorEhDono && (
                  <span className="text-[10px] text-slate-500">Somente o organizador</span>
                )}
              </div>
              {utilizadorEhDono && !viagemEncerrada ? (
                <form onSubmit={adicionarParticipante} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    required
                    value={emailNovoParticipante}
                    onChange={(event) => {
                      setEmailNovoParticipante(event.target.value);
                      setParticipanteAdicionado(false);
                    }}
                    placeholder="E-mail de uma conta TravelQuest"
                    disabled={adicionandoParticipante}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={adicionandoParticipante}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                  >
                    {adicionandoParticipante
                      ? <Loader2 size={14} className="animate-spin" />
                      : <MailPlus size={14} />}
                    {adicionandoParticipante ? 'Adicionando...' : 'Adicionar'}
                  </button>
                </form>
              ) : (
                <p className="text-[11px] text-slate-400">
                  {viagemEncerrada
                    ? 'A expedição foi encerrada e não aceita novos participantes.'
                    : 'Somente o organizador pode adicionar participantes.'}
                </p>
              )}
              {erroParticipante && (
                <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-200">{erroParticipante}</p>
              )}
              {participanteAdicionado && (
                <p className="mt-2 text-[11px] text-teal-300">Participante adicionado à expedição.</p>
              )}
            </div>
            <div className="rounded-xl bg-slate-900/70 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">País</p>
              <p className="mt-1 text-xs font-semibold text-slate-200">{viagem.pais_principal}</p>
            </div>
            {cidades.map((cidade, index) => (
              <div key={cidade.id} className="rounded-xl bg-slate-900/70 p-3">
                <p className="text-xs font-semibold text-slate-100">
                  {cidade.ordem_roteiro ?? index + 1}. {cidade.nome_cidade}
                </p>
                <div className="mt-2 grid grid-cols-1 gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Idioma</p>
                    <select
                      value={cidade.idioma_local}
                      disabled={!utilizadorEhDono || configuracaoSalvandoId !== null}
                      onChange={(event) => atualizarConfiguracaoCidade(cidade.id, 'idioma_local', event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-[11px] text-slate-200 disabled:opacity-70"
                    >
                      <option value="Francês">Francês (França, configuração anterior)</option>
                      <option value="Francês (França)">Francês (França)</option>
                      <option value="Francês (Canadá)">Francês (Canadá)</option>
                      <option value="Espanhol">Espanhol</option>
                      <option value="Inglês">Inglês</option>
                      <option value="Italiano">Italiano</option>
                      <option value="Português">Português (Brasil)</option>
                      <option value="Alemão">Alemão</option>
                      <option value="Japonês">Japonês</option>
                    </select>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Desafios</p>
                    <select
                      value={cidade.estilo_desafio}
                      disabled={!utilizadorEhDono || configuracaoSalvandoId !== null}
                      onChange={(event) => atualizarConfiguracaoCidade(cidade.id, 'estilo_desafio', event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-[11px] text-slate-200 disabled:opacity-70"
                    >
                      <option value="Todos">Todos (fotos e linguísticos)</option>
                      <option value="Somente Fotos da Cidade">Somente Fotos</option>
                      <option value="Desafios de Interação">Missões de Rua</option>
                    </select>
                  </div>
                </div>
                {utilizadorEhDono && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => void salvarConfiguracaoCidade(cidade)}
                      disabled={configuracaoSalvandoId !== null}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                    >
                      {configuracaoSalvandoId === cidade.id
                        ? <Loader2 size={14} className="animate-spin" />
                        : <Save size={14} />}
                      {configuracaoSalvandoId === cidade.id ? 'Salvando...' : 'Salvar configuração'}
                    </button>
                    {configuracaoSalvaId === cidade.id && (
                      <p className="mt-2 text-center text-[11px] text-teal-300">Configuração salva.</p>
                    )}
                  </div>
                )}
              </div>
            ))}
            {cidades.length === 0 && !loading && (
              <p className="p-2 text-xs text-slate-400">Esta viagem ainda não tem cidades configuradas.</p>
            )}
          </div>
        )}
      </section>

      {erro && (
        <div className="mb-5 p-3 bg-red-500/20 border border-red-500/50 text-red-200 rounded-xl text-xs">
          {erro}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Carregando roteiro e participantes...</div>
      ) : (
        <div className="space-y-6">
          <RankingViagem
            viagemId={viagem.id}
            userId={user.id}
            encerrado={viagemEncerrada}
            refreshKey={rankingAtualizacao}
            onRankingAtualizado={atualizarParticipantesRanking}
          />

          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Route size={16} /> Roteiro da Expedição
              </h2>
              <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-1 rounded-full font-bold">
                {cidades.length} {cidades.length === 1 ? 'cidade' : 'cidades'}
              </span>
            </div>

            {cidades.length === 0 ? (
              <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-2xl text-xs text-slate-400">
                Esta expedição ainda não tem cidades no roteiro.
              </div>
            ) : (
              <div className="space-y-2">
                {cidades.map((cidade, index) => {
                  const ativa = cidade.id === cidadeAtivaId;

                  return (
                    <button
                      key={cidade.id}
                      type="button"
                      onClick={() => setCidadeAtivaId(cidade.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                        ativa
                          ? 'bg-cyan-500/15 border-cyan-400/60'
                          : 'bg-slate-800 border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-bold ${
                          ativa ? 'bg-cyan-400 text-slate-950' : 'bg-slate-700 text-slate-300'
                        }`}>
                          {cidade.ordem_roteiro ?? index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-100 truncate">{cidade.nome_cidade}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {cidade.idioma_local} · {cidade.estilo_desafio}
                          </p>
                        </div>
                        <MapPin size={17} className={ativa ? 'ml-auto text-cyan-300' : 'ml-auto text-slate-500'} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {cidadeAtiva && (
            <section className="bg-slate-800/70 border border-slate-700 rounded-2xl p-4">
              <p className="text-[10px] uppercase tracking-wider text-cyan-400 mb-2">Etapa selecionada</p>
              <div className="flex items-start gap-3">
                <div className="bg-cyan-500/15 p-2 rounded-xl text-cyan-300">
                  <Compass size={20} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-100">{cidadeAtiva.nome_cidade}</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Idioma local: {cidadeAtiva.idioma_local} ({cidadeAtiva.codigo_voz})
                  </p>
                  <p className="text-xs text-slate-300 mt-2 flex items-center gap-1.5">
                    <Flag size={13} className="text-teal-300" /> {cidadeAtiva.estilo_desafio}
                  </p>
                </div>
              </div>
            </section>
          )}

          {cidadeAtiva && viagemEncerrada ? (
            <section className="rounded-2xl border border-slate-700 bg-slate-800/70 p-5 text-center">
              <LockKeyhole size={21} className="mx-auto text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-100">Missões encerradas</p>
              <p className="mt-1 text-xs text-slate-400">O ranking desta expedição está fechado.</p>
            </section>
          ) : cidadeAtiva && (
            <DesafioCard
              key={cidadeAtiva.id}
              cidadeAtiva={cidadeAtiva}
              user={user}
              viagemId={viagem.id}
              participantesRanking={participantesRanking}
              onDesafioConcluido={() => {
                void carregarDetalhes();
                setDiarioAtualizacao((atual) => atual + 1);
                setRankingAtualizacao((atual) => atual + 1);
              }}
            />
          )}

          {cidadeAtiva && (
            <MapaViagem
              cidadeAtiva={cidadeAtiva}
              paisPrincipal={viagem.pais_principal}
              viagemId={viagem.id}
              userId={user.id}
              podeEditarLink={utilizadorEhDono}
              salvandoLink={configuracaoSalvandoId === cidadeAtiva.id}
              linkSalvo={configuracaoSalvaId === cidadeAtiva.id}
              erroLink={erroConfiguracao}
              onLinkChange={(valor, campo = 'link_maps') => (
                atualizarConfiguracaoCidade(cidadeAtiva.id, campo, valor)
              )}
              onSalvarLink={() => salvarConfiguracaoCidade(cidadeAtiva)}
            />
          )}

          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Users size={16} /> Equipe da expedição
              </h2>
              <span className="text-[10px] text-slate-400">{membros.length} participantes</span>
            </div>

            <div className="space-y-2">
              {membros.map((membro) => {
                const perfil = membro.perfis;
                const eUtilizadorAtual = membro.user_id === user.id;
                const nome = perfil?.nome || (eUtilizadorAtual ? user.email.split('@')[0] : 'Participante');
                const email = perfil?.email || (eUtilizadorAtual ? user.email : null);

                return (
                  <div key={membro.user_id} className="bg-slate-800 border border-slate-700 p-3 rounded-xl flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center text-xs font-bold">
                      {nome.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {nome} {eUtilizadorAtual && <span className="text-cyan-300">(você)</span>}
                      </p>
                      {email && <p className="text-[10px] text-slate-400 truncate">{email}</p>}
                    </div>
                    <span className={`text-[10px] px-2 py-1 rounded-full font-medium ${
                      membro.papel === 'dono' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-teal-500/20 text-teal-300'
                    }`}>
                      {membro.papel === 'dono' ? 'Dono' : 'Colaborador'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <DiarioViagem viagemId={viagem.id} userId={user.id} refreshKey={diarioAtualizacao} />

          {cidadeAtiva && (
            <ScannerOCR
              cidadeAtiva={cidadeAtiva}
              viagemId={viagem.id}
              user={user}
              onRegistoCriado={() => setDiarioAtualizacao((atual) => atual + 1)}
            />
          )}

          <ConversorMoeda />
        </div>
      )}
    </div>
  );
}
