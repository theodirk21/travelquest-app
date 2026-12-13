import { useEffect, useState } from 'react';
import { ArrowRightLeft, Calculator, Loader2, RefreshCw } from 'lucide-react';

const formatar = (valor) => Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
const normalizar = (valor) => Number(valor.replace(',', '.'));

async function cotacaoEmBrl(moeda) {
  if (moeda === 'BRL') return 1;
  const resposta = await fetch(`https://economia.awesomeapi.com.br/json/last/${moeda}-BRL`);
  if (!resposta.ok) throw new Error(`A cotação de ${moeda} não está disponível.`);
  const dados = await resposta.json();
  const cotacao = dados[`${moeda}BRL`]?.bid;
  if (!cotacao) throw new Error(`A cotação de ${moeda} não está disponível.`);
  return Number(cotacao);
}

export default function ConversorMoeda() {
  const [moedas, setMoedas] = useState({});
  const [origem, setOrigem] = useState('CAD');
  const [destino, setDestino] = useState('BRL');
  const [valorOrigem, setValorOrigem] = useState('');
  const [valorDestino, setValorDestino] = useState('');
  const [taxa, setTaxa] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregarTaxa = async (novaOrigem = origem, novoDestino = destino) => {
    setCarregando(true);
    try {
      const [origemBrl, destinoBrl] = await Promise.all([
        cotacaoEmBrl(novaOrigem),
        cotacaoEmBrl(novoDestino),
      ]);
      const novaTaxa = origemBrl / destinoBrl;
      setTaxa(novaTaxa);
      if (normalizar(valorOrigem) > 0) setValorDestino((normalizar(valorOrigem) * novaTaxa).toFixed(2));
      setErro('');
    } catch (err) {
      console.error('Erro ao carregar cotação:', err);
      setTaxa(null);
      setErro(err.message || 'Não foi possível carregar este par de moedas.');
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    let ativo = true;

    async function carregarMoedasETaxa() {
      try {
        const resposta = await fetch('https://economia.awesomeapi.com.br/json/available/uniq');
        if (!resposta.ok) throw new Error('Catálogo de moedas indisponível.');
        const catalogo = await resposta.json();
        const [cadBrl, brlBrl] = await Promise.all([cotacaoEmBrl('CAD'), cotacaoEmBrl('BRL')]);
        if (!ativo) return;
        setMoedas(catalogo);
        setTaxa(cadBrl / brlBrl);
        setErro('');
      } catch (err) {
        console.error('Erro ao carregar conversor:', err);
        if (ativo) setErro('Não foi possível carregar as moedas. Tente atualizar.');
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    void carregarMoedasETaxa();
    return () => {
      ativo = false;
    };
  }, []);

  const alterarOrigem = (novaOrigem) => {
    setOrigem(novaOrigem);
    void carregarTaxa(novaOrigem, destino);
  };

  const alterarDestino = (novoDestino) => {
    setDestino(novoDestino);
    void carregarTaxa(origem, novoDestino);
  };

  const alterarValorOrigem = (valor) => {
    setValorOrigem(valor);
    const numero = normalizar(valor);
    setValorDestino(numero > 0 && taxa ? (numero * taxa).toFixed(2) : '');
  };

  const alterarValorDestino = (valor) => {
    setValorDestino(valor);
    const numero = normalizar(valor);
    setValorOrigem(numero > 0 && taxa ? (numero / taxa).toFixed(2) : '');
  };

  const inverterMoedas = () => {
    setOrigem(destino);
    setDestino(origem);
    setValorOrigem(valorDestino);
    setValorDestino(valorOrigem);
    void carregarTaxa(destino, origem);
  };

  const opcoes = Object.entries(moedas).sort(([codigoA], [codigoB]) => codigoA.localeCompare(codigoB));

  return (
    <section className="bg-slate-800/70 border border-slate-700 rounded-2xl p-4">
      <div className="flex justify-between items-center gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-cyan-400">Conversor rápido</p>
          <h2 className="font-bold text-slate-100 flex items-center gap-2 mt-1"><Calculator size={18} /> Qualquer moeda</h2>
        </div>
        <button type="button" onClick={() => void carregarTaxa()} disabled={carregando} className="p-2 text-cyan-400 hover:bg-cyan-500/10 rounded-lg disabled:opacity-50" aria-label="Atualizar cotação">
          {carregando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </button>
      </div>
      {erro && <p className="mt-3 text-xs text-amber-300">{erro}</p>}
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-end mt-4">
        <label className="text-[11px] text-slate-400">De
          <select value={origem} onChange={(event) => alterarOrigem(event.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-xl p-2 text-xs text-slate-100">
            {opcoes.map(([codigo, nome]) => <option key={codigo} value={codigo}>{codigo} — {nome}</option>)}
          </select>
        </label>
        <button type="button" onClick={inverterMoedas} className="mb-0.5 p-2 text-cyan-300 bg-cyan-500/10 rounded-lg hover:bg-cyan-500/20" aria-label="Inverter moedas"><ArrowRightLeft size={16} /></button>
        <label className="text-[11px] text-slate-400">Para
          <select value={destino} onChange={(event) => alterarDestino(event.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-xl p-2 text-xs text-slate-100">
            {opcoes.map(([codigo, nome]) => <option key={codigo} value={codigo}>{codigo} — {nome}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <input value={valorOrigem} onChange={(event) => alterarValorOrigem(event.target.value)} inputMode="decimal" placeholder={`Valor em ${origem}`} className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100" />
        <input value={valorDestino} onChange={(event) => alterarValorDestino(event.target.value)} inputMode="decimal" placeholder={`Valor em ${destino}`} className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100" />
      </div>
      {taxa && <p className="text-[11px] text-teal-300 mt-3">1 {origem} = {formatar(taxa)} {destino}</p>}
    </section>
  );
}
