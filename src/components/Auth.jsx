import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Mail, Lock, Sparkles, Camera, Compass, MapPin } from 'lucide-react';

export default function Auth({ onAuthSucesso, modoRecuperacaoSenha = false, onSenhaAtualizada }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [solicitandoRecuperacao, setSolicitandoRecuperacao] = useState(false);

  const solicitarRecuperacao = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErro('');
    setMensagem('');

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setMensagem('Se existir uma conta para este e-mail, enviaremos um link para redefinir a senha.');
    } catch (error) {
      console.error('Erro ao solicitar redefinição de senha:', error);
      setErro(error.message || 'Não foi possível enviar o link de redefinição.');
    } finally {
      setLoading(false);
    }
  };

  const atualizarSenha = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErro('');
    setMensagem('');

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMensagem('Senha atualizada. Você já pode continuar usando o TravelQuest.');
      onSenhaAtualizada?.();
    } catch (error) {
      console.error('Erro ao atualizar senha:', error);
      setErro(error.message || 'Não foi possível atualizar a senha.');
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErro('');

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data?.session) onAuthSucesso(data.session.user);
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data?.user) {
          setMensagem('Conta criada com sucesso!');
          onAuthSucesso(data.user);
        }
      }
    } catch (error) {
      console.error('Erro na autenticação:', error);
      setErro(error.message || 'Erro ao realizar autenticação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-story">
          <div className="auth-brand">
            <span className="auth-brand-mark"><Compass size={21} /></span>
            <span>TravelQuest</span>
          </div>
          <div className="auth-story-copy">
            <p className="auth-eyebrow">Viajar também é descobrir</p>
            <h1>O mundo fica melhor quando a gente explora.</h1>
            <p>Planeje em conjunto, viva pequenas aventuras e guarde cada história pelo caminho.</p>
          </div>
          <div className="auth-map-art" aria-hidden="true">
            <span className="auth-map-sun" />
            <span className="auth-map-route auth-map-route-one" />
            <span className="auth-map-route auth-map-route-two" />
            <span className="auth-map-pin auth-map-pin-one"><MapPin size={19} /></span>
            <span className="auth-map-pin auth-map-pin-two"><Camera size={17} /></span>
            <span className="auth-map-stamp">VÁ<br />MAIS<br />LONGE</span>
          </div>
          <p className="auth-story-footer">Seu próximo capítulo começa aqui.</p>
        </aside>

        <section className="auth-panel">
          <div className="auth-panel-topline">
            <span>{modoRecuperacaoSenha ? 'ACESSO SEGURO' : 'SUA PRÓXIMA VIAGEM'}</span>
            <span className="auth-panel-dot" />
          </div>
          <div className="auth-form-content">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">
            {modoRecuperacaoSenha
              ? 'Redefinir senha'
              : solicitandoRecuperacao
                ? 'Esqueceu a senha?'
                : isLogin ? 'Bem-vindo!' : 'Criar conta'}
          </h2>
          <p className="text-sm text-slate-400 font-medium mt-1">
            {modoRecuperacaoSenha
              ? 'Escolha uma nova senha para sua conta.'
              : solicitandoRecuperacao
                ? 'Informe seu e-mail e enviaremos um link de redefinição.'
                : isLogin ? 'Entre na sua conta para continuar.' : 'Crie uma conta para começar sua jornada.'}
          </p>
        </div>

        {erro && (
          <div className="p-4 bg-red-50 text-red-500 text-xs font-semibold rounded-2xl border border-red-100 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
            {erro}
          </div>
        )}

        {mensagem && (
          <div className="p-4 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-2xl border border-emerald-100">
            {mensagem}
          </div>
        )}

        <form
          onSubmit={modoRecuperacaoSenha
            ? atualizarSenha
            : solicitandoRecuperacao
              ? solicitarRecuperacao
              : handleAuth}
          className="space-y-4"
        >
          {!modoRecuperacaoSenha && (
            <div className="relative">
              <Mail className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
              <input 
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-[#F8FAFC] border border-slate-200 rounded-2xl text-slate-800 placeholder-slate-400 outline-none focus:border-[#00D2C4] focus:bg-white focus:ring-4 focus:ring-[#00D2C4]/10 transition-all text-sm"
                placeholder="Seu e-mail"
              />
            </div>
          )}

          {!solicitandoRecuperacao && (
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
              <input 
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-[#F8FAFC] border border-slate-200 rounded-2xl text-slate-800 placeholder-slate-400 outline-none focus:border-[#00D2C4] focus:bg-white focus:ring-4 focus:ring-[#00D2C4]/10 transition-all text-sm"
                placeholder={modoRecuperacaoSenha ? 'Nova senha (mínimo 6 caracteres)' : 'Senha (mínimo 6 caracteres)'}
              />
            </div>
          )}

          {!solicitandoRecuperacao && !modoRecuperacaoSenha && isLogin && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => { setSolicitandoRecuperacao(true); setErro(''); setMensagem(''); }}
                className="text-xs font-semibold text-slate-400 hover:text-[#00D2C4] transition"
              >
                Esqueceu a senha?
              </button>
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading} 
            className="w-full bg-[#00D2C4] hover:bg-[#00beb1] text-slate-100 font-bold py-4 px-6 rounded-2xl shadow-[0_10px_20px_rgba(0,210,196,0.3)] transition-all duration-200 flex justify-center items-center gap-2 active:scale-[0.98] text-base mt-2"
          >
            {loading
              ? 'Aguarde...'
              : modoRecuperacaoSenha
                ? 'Atualizar senha'
                : solicitandoRecuperacao
                  ? 'Enviar link'
                  : isLogin ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        {!modoRecuperacaoSenha && (
          <div className="text-center pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                if (solicitandoRecuperacao) setSolicitandoRecuperacao(false);
                else setIsLogin(!isLogin);
                setErro('');
                setMensagem('');
              }}
              className="text-xs text-slate-500 font-medium inline-flex items-center gap-1 hover:text-slate-800 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#00D2C4]" />
              {solicitandoRecuperacao ? (
                <>Voltar para <span className="text-[#00D2C4] font-bold ml-1">entrar</span></>
              ) : isLogin ? (
                <>Ainda não tem conta? <span className="text-[#00D2C4] font-bold ml-1">Cadastre-se</span></>
              ) : (
                <>Já tem uma conta? <span className="text-[#00D2C4] font-bold ml-1">Entre</span></>
              )}
            </button>
          </div>
        )}
          </div>
          <p className="auth-panel-footer">TravelQuest <span>·</span> Expedições feitas em conjunto</p>
        </section>
      </div>
    </main>
  );
}