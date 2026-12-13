import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Compass, Plus, MapPin, LogOut, Calendar, ChevronRight } from 'lucide-react';

export default function DashboardViagens({ user, onLogout, onNovaViagem, onSelecionarViagem }) {
  const [viagens, setViagens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;

    async function carregarViagens() {
      try {
        const { data: membrosData, error: membrosError } = await supabase
          .from('viagem_membros')
          .select(`
            viagem_id,
            papel,
            viagens (
              id,
              titulo,
              pais_principal,
              created_at
            )
          `)
          .eq('user_id', user.id);

        if (membrosError) throw membrosError;
        if (!ativo) return;

        const listaViagens = membrosData.map(m => ({
          ...m.viagens,
          papel: m.papel
        })).filter(v => v !== null);

        setErro('');
        setViagens(listaViagens);
      } catch (err) {
        console.error('Erro ao carregar viagens:', err);
        if (ativo) setErro('Erro ao carregar o histórico de viagens.');
      } finally {
        if (ativo) setLoading(false);
      }
    }

    void carregarViagens();

    return () => {
      ativo = false;
    };
  }, [user.id]);

  return (
    <div className="max-w-md mx-auto bg-slate-900 text-slate-100 min-h-screen p-6 rounded-3xl shadow-2xl border border-slate-800 flex flex-col justify-between">
      {/* Topo / Header */}
      <div>
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <div className="bg-cyan-500/20 p-2 rounded-xl text-cyan-400">
              <Compass size={24} />
            </div>
            <span className="font-bold tracking-wider text-cyan-400">TravelQuest</span>
          </div>
          <button 
            onClick={onLogout}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 transition-colors"
          >
            <LogOut size={16} /> Sair
          </button>
        </div>

        {/* Boas-vindas e Perfil */}
        <div className="bg-gradient-to-r from-cyan-600 to-teal-700 p-6 rounded-2xl mb-6 shadow-lg">
          <h1 className="text-xl font-black text-white">Olá, Explorador!</h1>
          <p className="text-cyan-100 text-xs mt-1 truncate">Conta: {user.email}</p>
        </div>

        {/* Secção de Viagens */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar size={16} /> As Suas Expedições & Histórico
          </h2>
          <button 
            onClick={onNovaViagem}
            className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs transition-colors flex items-center gap-1 shadow-md"
          >
            <Plus size={14} /> Nova Viagem
          </button>
        </div>

        {erro && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 text-red-200 rounded-xl text-xs">
            {erro}
          </div>
        )}

        {loading ? (
          <div className="text-center py-10 text-slate-400 text-xs">A carregar expedições...</div>
        ) : viagens.length === 0 ? (
          <div className="text-center py-12 bg-slate-800/40 rounded-2xl border border-slate-800 p-6 space-y-3">
            <MapPin className="mx-auto text-slate-600" size={36} />
            <p className="text-slate-300 text-sm font-medium">Ainda não tens nenhuma expedição.</p>
            <p className="text-slate-500 text-xs">Cria a tua primeira viagem a solo ou em conjunto com amigos!</p>
            <button 
              onClick={onNovaViagem}
              className="mt-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs transition-colors inline-flex items-center gap-1.5"
            >
              <Plus size={16} /> Criar Primeira Viagem
            </button>
          </div>
        ) : (
          <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
            {viagens.map((viagem) => (
              <div 
                key={viagem.id} 
                onClick={() => onSelecionarViagem(viagem)}
                className="bg-slate-800 hover:bg-slate-750 border border-slate-700/80 hover:border-cyan-500/50 p-4 rounded-2xl transition-all cursor-pointer flex justify-between items-center group shadow-md"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-white text-sm group-hover:text-cyan-300 transition-colors">
                      {viagem.titulo}
                    </h3>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      viagem.papel === 'dono' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-teal-500/20 text-teal-300'
                    }`}>
                      {viagem.papel === 'dono' ? 'Dono' : 'Colaborador'}
                    </span>
                  </div>
                  <p className="text-slate-400 text-xs flex items-center gap-1">
                    <MapPin size={12} className="text-cyan-400" /> {viagem.pais_principal}
                  </p>
                </div>
                <div className="bg-slate-900/80 p-2 rounded-xl text-slate-400 group-hover:text-cyan-400 group-hover:bg-cyan-500/15 transition-all">
                  <ChevronRight size={18} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rodapé informativo */}
      <div className="text-center pt-6 text-[11px] text-slate-500 border-t border-slate-800/80 mt-6">
        TravelQuest • Planeamento colaborativo em tempo real
      </div>
    </div>
  );
}