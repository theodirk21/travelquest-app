import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Compass, Plus, MapPin, LogOut, Calendar, ArrowUpRight, Sparkles } from 'lucide-react';
import { formatarDatasViagem, viagemEstaEncerrada } from '../lib/viagens';

export default function DashboardViagens({ user, onLogout, onNovaViagem, onSelecionarViagem }) {
  const [viagens, setViagens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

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
              data_inicio,
              data_fim,
              finalizada_em,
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

  const primeiroNome = user.email?.split('@')[0] || 'viajante';

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <a className="dashboard-brand" href="#" aria-label="TravelQuest início">
          <span className="dashboard-brand-mark"><Compass size={20} /></span>
          <span>travel<span>quest</span></span>
        </a>
        <div className="dashboard-account">
          <span className="dashboard-account-email">{user.email}</span>
          <button type="button" onClick={onLogout} className="dashboard-logout">
            <LogOut size={15} /> <span>Sair</span>
          </button>
        </div>
      </header>

      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="dashboard-kicker"><Sparkles size={14} /> SEU DIÁRIO DE EXPEDIÇÕES</span>
          <h1>Olá, {primeiroNome}.<br /><em>Para onde vamos?</em></h1>
          <p>Planeje com quem você gosta. O resto vira história.</p>
        </div>
        <div className="dashboard-hero-art" aria-hidden="true">
          <div className="dashboard-sun" />
          <div className="dashboard-hill dashboard-hill-back" />
          <div className="dashboard-hill dashboard-hill-front" />
          <div className="dashboard-route">
            <span className="dashboard-route-point dashboard-route-start" />
            <span className="dashboard-route-point dashboard-route-end"><MapPin size={17} /></span>
          </div>
          <span className="dashboard-hero-stamp">VÁ<br />MAIS<br />LONGE</span>
        </div>
        <div className="dashboard-hero-index">01 <span>/</span> EXPLORE</div>
      </section>

      <section className="dashboard-trips">
        <div className="dashboard-section-heading">
          <div>
            <p className="dashboard-section-kicker">SEU MAPA PESSOAL</p>
            <h2>Suas expedições <span>{viagens.length.toString().padStart(2, '0')}</span></h2>
          </div>
          <button type="button" onClick={onNovaViagem} className="dashboard-create">
            <Plus size={17} /> Nova viagem
          </button>
        </div>

        {erro && (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {erro}
          </div>
        )}

        {loading ? (
          <div className="dashboard-loading">Preparando seu mapa de viagens…</div>
        ) : viagens.length === 0 ? (
          <div className="dashboard-empty">
            <div className="dashboard-empty-icon"><MapPin size={25} /></div>
            <p className="dashboard-empty-kicker">TODA GRANDE VIAGEM COMEÇA COM UMA IDEIA</p>
            <h3>Seu mapa ainda está em branco.</h3>
            <p>Crie sua primeira expedição, adicione destinos e convide seus companheiros de viagem.</p>
            <button type="button" onClick={onNovaViagem} className="dashboard-create">
              <Plus size={17} /> Criar minha primeira viagem
            </button>
          </div>
        ) : (
          <div className="dashboard-trip-grid">
            {viagens.map((viagem, index) => {
              const encerrada = viagemEstaEncerrada(viagem, agora);

              return (
                <button
                  type="button"
                  key={viagem.id}
                  onClick={() => onSelecionarViagem(viagem)}
                  className={`dashboard-trip-card dashboard-trip-card-${index % 3}${encerrada ? ' is-closed' : ''}`}
                >
                  <span className="dashboard-trip-number">EXPEDIÇÃO {String(index + 1).padStart(2, '0')}</span>
                  <span className="dashboard-trip-icon"><MapPin size={18} /></span>
                  <span className="dashboard-trip-title">{viagem.titulo}</span>
                  <span className="dashboard-trip-country">{viagem.pais_principal}</span>
                  <span className="dashboard-trip-date">
                    <Calendar size={13} /> {formatarDatasViagem(viagem.data_inicio, viagem.data_fim)}
                  </span>
                  {encerrada && (
                    <span className="dashboard-trip-closed">Ranking finalizado</span>
                  )}
                  <span className={`dashboard-trip-role ${viagem.papel === 'dono' ? 'is-owner' : ''}`}>
                    {viagem.papel === 'dono' ? 'Organizador' : 'Colaborador'}
                  </span>
                  <span className="dashboard-trip-open"><ArrowUpRight size={18} /></span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <footer className="dashboard-footer">
        <span>TRAVELQUEST</span>
        <span>Feito para as histórias que ainda estão por vir.</span>
        <Calendar size={15} />
      </footer>
    </main>
  );
}