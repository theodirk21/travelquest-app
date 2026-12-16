import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import Auth from './components/Auth';
import DashboardViagens from './components/DashboardViagens';
import DetalhesViagem from './components/DetalhesViagem';
import SetupViagem from './components/SetupViagem';

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modoRecuperacaoSenha, setModoRecuperacaoSenha] = useState(false);
  
  // Estados de navegação interna do app
  const [view, setView] = useState('dashboard'); // 'dashboard' | 'nova-viagem' | 'detalhes-viagem'
  const [viagemSelecionada, setViagemSelecionada] = useState(null);

  // Função auxiliar para garantir que o perfil existe na tabela 'perfis'
  const garantirPerfil = async (currentUser) => {
    if (!currentUser) return;
    
    const { error } = await supabase
      .from('perfis')
      .upsert([
        { 
          id: currentUser.id, 
          email: currentUser.email, 
          nome: currentUser.email.split('@')[0] 
        }
      ], { onConflict: 'id' });

    if (error) {
      console.error('Erro ao garantir perfil:', error);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        garantirPerfil(session.user);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === 'PASSWORD_RECOVERY') setModoRecuperacaoSenha(true);
      if (session?.user) {
        garantirPerfil(session.user);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-cyan-400">
        Carregando o TravelQuest...
      </div>
    );
  }

// Se não estiver autenticado, mostra a tela de login ou cadastro.
if (!session) {
  return <Auth onAuthSucesso={() => {}} />;
} 
  if (modoRecuperacaoSenha) {
    return (
      <div className="min-h-screen bg-slate-950 py-6 px-4">
        <Auth
          modoRecuperacaoSenha
          onAuthSucesso={() => {}}
          onSenhaAtualizada={() => setModoRecuperacaoSenha(false)}
        />
      </div>
    );
  }
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setView('dashboard');
    setViagemSelecionada(null);
  };

  // Fluxo de navegação quando autenticado
  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 md:px-8">
      {view === 'dashboard' && (
        <DashboardViagens 
          user={session.user} 
          onLogout={handleLogout}
          onNovaViagem={() => setView('nova-viagem')}
          onSelecionarViagem={(viagem) => {
            setViagemSelecionada(viagem);
            setView('detalhes-viagem');
          }}
        />
      )}

      {view === 'nova-viagem' && (
        <SetupViagem 
          user={session.user}
          onLogout={handleLogout}
          onViagemCriada={() => {
            setView('dashboard'); // Volta ao dashboard após criar
          }}
        />
      )}

      {view === 'detalhes-viagem' && viagemSelecionada && (
        <DetalhesViagem
          viagem={viagemSelecionada}
          user={session.user}
          onVoltar={() => {
            setView('dashboard');
            setViagemSelecionada(null);
          }}
        />
      )}
    </div>
  );
}