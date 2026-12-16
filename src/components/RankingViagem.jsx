import { useEffect, useState } from 'react';
import { Crown, Loader2, RefreshCw, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';

const estilosPosicao = [
  'bg-amber-400/20 text-amber-300 border-amber-400/30',
  'bg-slate-300/15 text-slate-200 border-slate-300/20',
  'bg-orange-500/15 text-orange-300 border-orange-500/30',
];

async function buscarRanking(viagemId) {
  const { data, error } = await supabase.rpc('ranking_viagem', { p_viagem_id: viagemId });
  if (error) throw error;
  return data ?? [];
}

export default function RankingViagem({
  viagemId,
  userId,
  encerrado = false,
  refreshKey,
  onRankingAtualizado,
}) {
  const [participantes, setParticipantes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const empatadosNaLideranca = participantes.filter(
    (participante) => participante.pontos_totais === participantes[0]?.pontos_totais,
  );

  const carregarRanking = async () => {
    try {
      const dados = await buscarRanking(viagemId);
      setParticipantes(dados);
      onRankingAtualizado(dados);
      setErro('');
    } catch (err) {
      console.error('Erro ao carregar ranking:', err);
      setErro('Não foi possível carregar o ranking desta expedição.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ativo = true;

    async function atualizarRanking() {
      try {
        const dados = await buscarRanking(viagemId);
        if (!ativo) return;
        setParticipantes(dados);
        onRankingAtualizado(dados);
        setErro('');
      } catch (err) {
        console.error('Erro ao carregar ranking:', err);
        if (ativo) setErro('Não foi possível carregar o ranking desta expedição.');
      } finally {
        if (ativo) setLoading(false);
      }
    }

    void atualizarRanking();
    const intervalo = encerrado
      ? null
      : window.setInterval(() => {
        void atualizarRanking();
      }, 10000);

    return () => {
      ativo = false;
      if (intervalo !== null) window.clearInterval(intervalo);
    };
  }, [viagemId, encerrado, refreshKey, onRankingAtualizado]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
          <Trophy size={16} /> {encerrado ? 'Resultado final' : 'Ranking da Expedição'}
        </h2>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void carregarRanking();
          }}
          disabled={loading}
          className="p-1.5 text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-colors disabled:opacity-50"
          aria-label="Atualizar ranking"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      <p className="mb-3 text-[10px] text-slate-500">
        {encerrado ? 'Classificação final da expedição.' : 'Atualizado automaticamente a cada 10 segundos.'}
      </p>

      {erro && (
        <div className="p-3 bg-red-500/20 border border-red-500/40 text-red-200 rounded-xl text-xs">
          {erro}
        </div>
      )}

      {loading ? (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl py-6 text-center text-xs text-slate-400">
          <Loader2 size={18} className="animate-spin mx-auto mb-2 text-cyan-400" />
          Carregando classificação...
        </div>
      ) : participantes.length === 0 ? (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-4 text-center text-xs text-slate-400">
          Ainda não há participantes no ranking.
        </div>
      ) : (
        <>
          {encerrado && (
            <div className="mb-3 flex items-center gap-3 rounded-xl border border-amber-300/25 bg-amber-300/10 p-3">
              <Trophy size={19} className="shrink-0 text-amber-300" />
              <p className="min-w-0 text-xs text-amber-100">
                <span className="font-bold">
                  {empatadosNaLideranca.length > 1
                    ? `Empate: ${empatadosNaLideranca.map((participante) => participante.nome).join(', ')}`
                    : `Vencedor: ${participantes[0].nome}`}
                </span>
                <span className="ml-1 text-amber-100/70">com {participantes[0].pontos_totais} pts</span>
              </p>
            </div>
          )}
          <div className="space-y-2">
            {participantes.map((participante, index) => {
              const eUtilizadorAtual = participante.perfil_id === userId;
              const estiloPosicao = estilosPosicao[index] || 'bg-slate-700 text-slate-300 border-slate-600';

              return (
                <div
                  key={participante.perfil_id}
                  className={`flex items-center gap-3 border p-3 rounded-xl ${
                    eUtilizadorAtual ? 'bg-cyan-500/10 border-cyan-400/40' : 'bg-slate-800 border-slate-700'
                  }`}
                >
                  <span className={`w-7 h-7 shrink-0 flex items-center justify-center border rounded-full text-xs font-black ${estiloPosicao}`}>
                    {index === 0 ? <Crown size={14} /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {participante.nome} {eUtilizadorAtual && <span className="text-cyan-300">(você)</span>}
                    </p>
                    <p className="text-[10px] text-slate-400">{participante.papel === 'dono' ? 'Organizador' : 'Colaborador'}</p>
                  </div>
                  <span className="text-sm font-black text-amber-300">{participante.pontos_totais} pts</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
