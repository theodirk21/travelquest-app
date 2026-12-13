import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Mail, Lock, Sparkles, Camera } from 'lucide-react';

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
    <div className="w-full max-w-md mx-auto bg-white rounded-[32px] shadow-[0_20px_50px_rgba(0,0,0,0.08)] border border-slate-100 overflow-hidden my-8">
      {/* Topo estilo ilustração igual à referência */}
      <div className="bg-gradient-to-br from-[#00D2C4] to-[#00A396] p-8 text-center relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        
        <div className="inline-flex p-4 bg-white/20 backdrop-blur-md rounded-3xl text-white shadow-lg mb-2">
          <Camera className="w-10 h-10" />
        </div>
        
        <div className="w-16 h-1.5 bg-white/30 rounded-full mx-auto mt-3" />
      </div>

      {/* Formulário */}
      <div className="p-8 space-y-6">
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
            className="w-full bg-[#00D2C4] hover:bg-[#00beb1] text-white font-bold py-4 px-6 rounded-2xl shadow-[0_10px_20px_rgba(0,210,196,0.3)] transition-all duration-200 flex justify-center items-center gap-2 active:scale-[0.98] text-base mt-2"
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
          <div className="text-center pt-2 border-t border-slate-100">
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
    </div>
  );
}