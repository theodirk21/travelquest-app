import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Compass, UserPlus, Trash2, MapPin, Sparkles, LogOut, Check, CalendarDays } from 'lucide-react';

export default function SetupViagem({ user, onLogout, onViagemCriada }) {
  const [tituloViagem, setTituloViagem] = useState('');
  const [paisPrincipal, setPaisPrincipal] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [emailConvidado, setEmailConvidado] = useState('');
  
  // Lista de participantes (por defeito, inclui o próprio utilizador logado)
  const [colaboradores, setColaboradores] = useState([
    { id: user.id, email: user.email, nome: user.email.split('@')[0] }
  ]);
  
  const [cidades, setCidades] = useState([
    { id: 1, nome: '', idioma: 'Francês (França)', estilo: 'Somente Fotos da Cidade', ordem: 1 }
  ]);

  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  // Adicionar participante pesquisando na tabela perfis do Supabase
  const handleAdicionarColaborador = async (e) => {
    e.preventDefault();
    if (!emailConvidado.trim()) return;

    try {
      setErro('');
      const { data, error } = await supabase
        .rpc('buscar_perfil_por_email', { p_email: emailConvidado.trim() });
      const perfilEncontrado = data?.[0];

      if (error || !perfilEncontrado) {
        setErro('Utilizador não encontrado. Certifique-se de que o participante já tem conta no TravelQuest!');
        return;
      }

      if (colaboradores.some(c => c.id === perfilEncontrado.id)) {
        setErro('Este participante já foi adicionado à viagem.');
        return;
      }

      setColaboradores(prevColaboradores => [...prevColaboradores, perfilEncontrado]);
      setEmailConvidado('');
    } catch (err) {
      console.error(err);
      setErro('Erro ao procurar participante.');
    }
  };

  const removerColaborador = (id) => {
    if (id === user.id) return;
    setColaboradores(colaboradores.filter(c => c.id !== id));
  };

  const adicionarCidade = () => {
    setCidades([...cidades, { 
      id: Date.now(), 
      nome: '', 
      idioma: 'Espanhol', 
      estilo: 'Somente Fotos da Cidade', 
      ordem: cidades.length + 1 
    }]);
  };

  const removerCidade = (id) => {
    if (cidades.length === 1) return;
    setCidades(cidades.filter(c => c.id !== id));
  };

  const salvarExpedicao = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErro('');

    try {
      const pais = paisPrincipal.trim();
      const cidadesNormalizadas = cidades.map((cidade) => ({
        ...cidade,
        nome: cidade.nome.trim(),
      }));

      if (!dataInicio || !dataFim) {
        throw new Error('Informe as datas de partida e retorno.');
      }

      if (dataFim < dataInicio) {
        throw new Error('A data de retorno não pode ser anterior à data de partida.');
      }

      if (!pais || cidadesNormalizadas.some((cidade) => !cidade.nome)) {
        throw new Error('Informe um país e todas as cidades do roteiro.');
      }

      for (const cidade of cidadesNormalizadas) {
        const query = new URLSearchParams({
          format: 'jsonv2',
          limit: '1',
          city: cidade.nome,
          country: pais,
        });
        const resposta = await fetch(`https://nominatim.openstreetmap.org/search?${query.toString()}`);
        if (!resposta.ok) throw new Error('Não foi possível validar a localização agora. Tente novamente.');

        const resultados = await resposta.json();
        if (resultados.length === 0) {
          throw new Error(`Não encontramos a cidade "${cidade.nome}" em "${pais}". Verifique os nomes informados.`);
        }
      }

      // 1. Inserir a Viagem
      const { data: viagemData, error: viagemError } = await supabase
        .from('viagens')
        .insert([{ 
          titulo: tituloViagem, 
          pais_principal: pais,
          data_inicio: dataInicio,
          data_fim: dataFim,
          created_by: user.id,
        }])
        .select()
        .single();

      if (viagemError) throw viagemError;
      const viagemId = viagemData.id;

      // 2. Registar o criador e os participantes selecionados
      const { error: donoError } = await supabase
        .from('viagem_membros')
        .insert({
          viagem_id: viagemId,
          user_id: user.id,
          papel: 'dono',
        });

      if (donoError) throw donoError;

      const outrosColaboradores = colaboradores.filter((colaborador) => colaborador.id !== user.id);
      if (outrosColaboradores.length > 0) {
        const { error: membrosError } = await supabase
          .from('viagem_membros')
          .insert(outrosColaboradores.map((colaborador) => ({
            viagem_id: viagemId,
            user_id: colaborador.id,
            papel: 'colaborador',
          })));

        if (membrosError) throw membrosError;
      }

      // 3. Dicionário de códigos de voz seguros
      const codigoVozMap = {
        'Francês': 'fr-FR',
        'Francês (França)': 'fr-FR',
        'Francês (Canadá)': 'fr-CA',
        'Espanhol': 'ES',
        'Inglês': 'EN',
        'Italiano': 'IT',
        'Português': 'PT',
        'Alemão': 'DE',
        'Japonês': 'JA'
      };

      // 4. Inserir as Cidades do Roteiro
      const cidadesPayload = cidadesNormalizadas.map(c => ({
        viagem_id: viagemId,
        nome_cidade: c.nome,
        idioma_local: c.idioma,
        estilo_desafio: c.estilo,
        codigo_voz: codigoVozMap[c.idioma] || 'EN',
        ordem_roteiro: parseInt(c.ordem) || 1
      }));

      const { error: cidadesError } = await supabase
        .from('cidades_roteiro')
        .insert(cidadesPayload);

      if (cidadesError) throw cidadesError;

      alert('Expedição criada com sucesso!');
      if (onViagemCriada) onViagemCriada(viagemData);

    } catch (err) {
      console.error('Erro ao guardar viagem:', err);
      setErro(err.message || 'Erro ao guardar a expedição.');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="max-w-5xl mx-auto bg-slate-900 text-slate-100 min-h-screen p-5 md:p-9 rounded-[2rem] shadow-2xl border border-slate-800">
      {/* Topo / Header */}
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

      <div className="bg-gradient-to-r from-cyan-600 to-teal-700 p-6 rounded-2xl mb-6 shadow-lg">
        <h1 className="text-xl font-black text-slate-100 flex items-center gap-2">
          <Sparkles size={20} /> Nova Expedição Colaborativa
        </h1>
        <p className="text-cyan-100 text-xs mt-1">
          Monte o roteiro, escolha as datas e convide participantes. O ranking encerra no retorno ou quando o organizador finalizar.
        </p>
      </div>

      {erro && (
        <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 text-red-200 rounded-xl text-xs">
          {erro}
        </div>
      )}

      <form onSubmit={salvarExpedicao} className="space-y-6">
        {/* Detalhes da Viagem */}
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">Título da Viagem</label>
            <input 
              type="text" 
              required
              value={tituloViagem}
              onChange={(e) => setTituloViagem(e.target.value)}
              placeholder="Ex: Mochilão Europa 2026"
              className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-400 text-slate-100"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">País Principal</label>
            <input 
              type="text" 
              required
              value={paisPrincipal}
              onChange={(e) => setPaisPrincipal(e.target.value)}
              placeholder="Ex: Itália"
              className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-400 text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trip-start-date" className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <CalendarDays size={14} /> Data de partida
              </label>
              <input
                id="trip-start-date"
                type="date"
                required
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-400 text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="trip-end-date" className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <CalendarDays size={14} /> Data de retorno
              </label>
              <input
                id="trip-end-date"
                type="date"
                required
                min={dataInicio || undefined}
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-400 text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Gestão de Participantes */}
        <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <UserPlus size={16} /> Participantes da Expedição
            </label>
            <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full font-bold">
              {colaboradores.length} {colaboradores.length === 1 ? 'Participante' : 'Participantes'}
            </span>
          </div>

          <p className="text-[11px] text-slate-400">
            Adiciona os e-mails dos participantes que vão planear e aceder a esta viagem contigo:
          </p>
          
          <div className="space-y-2">
            {colaboradores.map((c) => (
              <div key={c.id} className="flex justify-between items-center bg-slate-800 px-3 py-2.5 rounded-xl text-xs border border-slate-700">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-cyan-400"></div>
                  <span className="font-medium text-slate-100">{c.email}</span>
                  {c.id === user.id && <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-1.5 py-0.5 rounded">Tu (Organizador)</span>}
                </div>
                {c.id !== user.id && (
                  <button type="button" onClick={() => removerColaborador(c.id)} className="text-red-400 hover:text-red-300 transition-colors">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Adicionar Participante por email */}
          <div className="flex gap-2 pt-2 border-t border-slate-700/50">
            <input 
              type="email" 
              value={emailConvidado}
              onChange={(e) => setEmailConvidado(e.target.value)}
              placeholder="participante@exemplo.com"
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-cyan-400 text-slate-100"
            />
            <button 
              type="button"
              onClick={handleAdicionarColaborador}
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors flex items-center gap-1 shadow-md"
            >
              + Adicionar
            </button>
          </div>
        </div>

        {/* Roteiro de Cidades */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin size={16} /> Roteiro de Cidades
            </label>
            <button 
              type="button" 
              onClick={adicionarCidade}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold"
            >
              + Adicionar Cidade
            </button>
          </div>

          {cidades.map((cidade, index) => (
            <div key={cidade.id} className="bg-slate-800 p-4 rounded-2xl border border-slate-700 space-y-3 relative">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-cyan-300">Cidade #{index + 1}</span>
                {cidades.length > 1 && (
                  <button type="button" onClick={() => removerCidade(cidade.id)} className="text-red-400 hover:text-red-300">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>

              <input 
                type="text" 
                required
                value={cidade.nome}
                onChange={(e) => {
                  const novas = [...cidades];
                  novas[index].nome = e.target.value;
                  setCidades(novas);
                }}
                placeholder="Nome da cidade (Ex: Paris)"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs focus:outline-none focus:border-cyan-400 text-slate-100"
              />
              <p className="text-[10px] text-slate-500">
                A cidade será validada no país informado antes de criar a expedição.
              </p>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400">Ordem</span>
                  <input 
                    type="number"
                    min="1"
                    required
                    value={cidade.ordem}
                    onChange={(e) => {
                      const novas = [...cidades];
                      novas[index].ordem = e.target.value;
                      setCidades(novas);
                    }}
                    className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-xl p-2 text-xs text-slate-100"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-slate-400">Idioma Local</span>
                  <select 
                    value={cidade.idioma}
                    onChange={(e) => {
                      const novas = [...cidades];
                      novas[index].idioma = e.target.value;
                      setCidades(novas);
                    }}
                    className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-xl p-2 text-xs text-slate-100"
                  >
                    <option value="Francês (França)">Francês (França)</option>
                    <option value="Francês (Canadá)">Francês (Canadá)</option>
                    <option value="Espanhol">Espanhol</option>
                    <option value="Inglês">Inglês</option>
                    <option value="Italiano">Italiano</option>
                    <option value="Português">Português</option>
                    <option value="Alemão">Alemão</option>
                    <option value="Japonês">Japonês</option>
                  </select>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400">Estilo de Desafio</span>
                  <select 
                    value={cidade.estilo}
                    onChange={(e) => {
                      const novas = [...cidades];
                      novas[index].estilo = e.target.value;
                      setCidades(novas);
                    }}
                    className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-xl p-2 text-xs text-slate-100"
                  >
                    <option value="Todos">Todos (fotos e linguísticos)</option>
                    <option value="Somente Fotos da Cidade">Somente Fotos</option>
                    <option value="Desafios de Interação">Missões de Rua</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold p-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2"
        >
          {loading ? 'A criar expedição...' : <><Check size={18} /> Iniciar Expedição em Conjunto</>}
        </button>
      </form>
    </div>
  );
}