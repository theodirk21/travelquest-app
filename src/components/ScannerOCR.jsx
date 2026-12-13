import { useEffect, useRef, useState } from 'react';
import { Camera, ClipboardCopy, ImagePlus, Loader2, ScanText, Save, Sparkles } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { supabase } from '../lib/supabase';

function gerarIdArquivo() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return Array.from(crypto.getRandomValues(new Uint32Array(4)), (valor) => valor.toString(36)).join('');
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function prepararImagemParaOcr(imagem) {
  if (typeof createImageBitmap !== 'function') return imagem;

  try {
    const bitmap = await createImageBitmap(imagem);
    const tamanhoMaximo = 1600;
    const escala = Math.min(1, tamanhoMaximo / Math.max(bitmap.width, bitmap.height));

    if (escala === 1) {
      bitmap.close();
      return imagem;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const imagemOtimizada = await new Promise((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.85);
    });

    return imagemOtimizada || imagem;
  } catch (error) {
    console.warn('Não foi possível otimizar a imagem para OCR:', error);
    return imagem;
  }
}

export default function ScannerOCR({ cidadeAtiva, viagemId, user, onRegistoCriado }) {
  const [imagem, setImagem] = useState(null);
  const [texto, setTexto] = useState('');
  const [traducao, setTraducao] = useState('');
  const [idiomaOrigem, setIdiomaOrigem] = useState('fr');
  const [progresso, setProgresso] = useState(0);
  const [processando, setProcessando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const cameraInputRef = useRef(null);
  const galeriaInputRef = useRef(null);
  const workerRef = useRef(null);
  const workerLanguageRef = useRef(null);

  useEffect(() => () => {
    if (workerRef.current) {
      void workerRef.current.terminate();
    }
  }, []);

  const selecionarImagem = (event) => {
    const ficheiro = event.target.files?.[0] || null;

    if (ficheiro && (!ficheiro.type.startsWith('image/') || ficheiro.size > 8 * 1024 * 1024)) {
      setErro('Escolha uma imagem válida de até 8 MB.');
      event.target.value = '';
      return;
    }

    setImagem(ficheiro);
    setTexto('');
    setTraducao('');
    setErro('');
    setProgresso(0);
  };

  const extrairTexto = async () => {
    if (!imagem) {
      setErro('Escolha ou tire uma foto antes de iniciar a leitura.');
      return;
    }

    setProcessando(true);
    setErro('');
    setTraducao('');

    try {
      const idiomaOcr = idiomaOrigem === 'fr' ? 'fra' : 'eng';
      const logger = (mensagem) => {
        if (mensagem.status === 'recognizing text') {
          setProgresso(Math.round(mensagem.progress * 100));
        }
      };

      if (!workerRef.current) {
        workerRef.current = await createWorker(idiomaOcr, 1, { logger });
        workerLanguageRef.current = idiomaOcr;
      } else if (workerLanguageRef.current !== idiomaOcr) {
        await workerRef.current.reinitialize(idiomaOcr);
        workerLanguageRef.current = idiomaOcr;
      }

      const imagemOtimizada = await prepararImagemParaOcr(imagem);
      const { data } = await workerRef.current.recognize(imagemOtimizada);

      const textoExtraido = data.text.trim();
      if (!textoExtraido) throw new Error('Não foi possível identificar texto nesta imagem.');
      setTexto(textoExtraido);
    } catch (err) {
      console.error('Erro ao extrair texto:', err);
      setErro(err.message || 'Não foi possível ler o texto da imagem.');
    } finally {
      setProcessando(false);
    }
  };

  const traduzirTexto = async () => {
    if (!texto) return;

    setProcessando(true);
    setErro('');

    try {
      const textoParaTraduzir = texto.slice(0, 500);
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(textoParaTraduzir)}&langpair=${idiomaOrigem}|pt-BR`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('O serviço de tradução não está disponível agora.');

      const data = await response.json();
      const textoTraduzido = data.responseData?.translatedText;
      if (!textoTraduzido) throw new Error('Não foi possível traduzir o texto identificado.');

      setTraducao(textoTraduzido);
    } catch (err) {
      console.error('Erro ao traduzir texto:', err);
      setErro(err.message || 'Não foi possível traduzir o texto.');
    } finally {
      setProcessando(false);
    }
  };

  const copiarTexto = async (conteudo) => {
    try {
      await navigator.clipboard.writeText(conteudo);
    } catch (err) {
      console.error('Erro ao copiar texto:', err);
      setErro('Não foi possível copiar o texto neste navegador.');
    }
  };

  const guardarNoDiario = async () => {
    if (!texto) {
      setErro('Digite ou extraia um texto antes de guardar no diário.');
      return;
    }

    setSalvando(true);
    setErro('');
    let fotoPath;

    try {
      if (imagem) {
        const extensao = imagem.name.split('.').pop()?.toLowerCase() || 'jpg';
        fotoPath = `${viagemId}/${user.id}/ocr-${gerarIdArquivo()}.${extensao}`;
        const { error: uploadError } = await supabase.storage
          .from('fotos-viagem')
          .upload(fotoPath, imagem, { contentType: imagem.type, upsert: false });

        if (uploadError) throw uploadError;
      }

      const conteudo = traducao
        ? `Texto lido: ${texto}\n\nTradução: ${traducao}`
        : `Texto lido: ${texto}`;

      const { error: diarioError } = await supabase
        .from('diario_registros')
        .insert({
          viagem_id: viagemId,
          cidade_id: cidadeAtiva.id,
          perfil_id: user.id,
          tipo: 'ocr',
          conteudo,
          foto_path: fotoPath,
        });

      if (diarioError) throw diarioError;

      setImagem(null);
      setTexto('');
      setTraducao('');
      setProgresso(0);
      onRegistoCriado?.();
    } catch (err) {
      console.error('Erro ao guardar OCR no diário:', err);
      if (fotoPath) await supabase.storage.from('fotos-viagem').remove([fotoPath]);
      setErro(err.message || 'Não foi possível guardar a leitura no diário.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section className="bg-slate-800/70 border border-slate-700 rounded-2xl p-4">
      <p className="text-[10px] uppercase tracking-wider text-cyan-400">Scanner de viagem</p>
      <h2 className="font-bold text-slate-100 mt-1 flex items-center gap-2"><ScanText size={18} /> Ler e traduzir texto</h2>
      <p className="text-xs text-slate-400 mt-2">Fotografe um menu, placa ou rótulo, ou digite o texto diretamente para traduzir mais rápido.</p>

      {erro && <div className="mt-3 p-3 bg-red-500/20 border border-red-500/40 text-red-200 rounded-xl text-xs">{erro}</div>}

      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={selecionarImagem} className="hidden" />
      <input ref={galeriaInputRef} type="file" accept="image/*" onChange={selecionarImagem} className="hidden" />
      <div className="grid grid-cols-2 gap-2 mt-4">
        <button type="button" onClick={() => cameraInputRef.current?.click()} className="bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 font-semibold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5">
          <Camera size={15} /> Tirar foto
        </button>
        <button type="button" onClick={() => galeriaInputRef.current?.click()} className="bg-slate-700 hover:bg-slate-600 text-slate-100 font-semibold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5">
          <ImagePlus size={15} /> Galeria
        </button>
      </div>

      <label className="block text-[11px] text-slate-400 mt-3">
        Idioma do texto
        <select value={idiomaOrigem} onChange={(event) => setIdiomaOrigem(event.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100">
          <option value="fr">Francês</option>
          <option value="en">Inglês</option>
        </select>
      </label>

      <label className="block text-[11px] text-slate-400 mt-3">
        Texto para traduzir
        <textarea
          value={texto}
          onChange={(event) => {
            setTexto(event.target.value);
            setTraducao('');
          }}
          rows={4}
          placeholder="Digite ou cole aqui o texto de um menu, placa ou rótulo..."
          className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 resize-y"
        />
      </label>

      {imagem && <p className="text-[11px] text-teal-300 mt-2 truncate">Imagem selecionada: {imagem.name}</p>}

      <button type="button" onClick={extrairTexto} disabled={!imagem || processando} className="w-full mt-3 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl text-xs flex justify-center items-center gap-2">
        {processando ? <Loader2 size={16} className="animate-spin" /> : <ScanText size={16} />}
        {processando ? `A ler texto... ${progresso}%` : 'Extrair texto da imagem'}
      </button>

      {texto && (
        <div className="mt-4 space-y-3">
          <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-3">
            <div className="flex justify-between gap-3 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wide text-cyan-300">Texto para tradução</span>
              <button type="button" onClick={() => copiarTexto(texto)} className="text-cyan-300 hover:text-cyan-200" aria-label="Copiar texto">
                <ClipboardCopy size={15} />
              </button>
            </div>
            <p className="whitespace-pre-wrap text-xs text-slate-200">{texto}</p>
          </div>

          <button type="button" onClick={traduzirTexto} disabled={processando} className="w-full bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-100 font-semibold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5">
            <Sparkles size={15} /> Traduzir para português
          </button>

          {traducao && (
            <div className="bg-teal-500/10 border border-teal-400/25 rounded-xl p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-teal-300 mb-2">Tradução</p>
              <p className="whitespace-pre-wrap text-xs text-teal-50">{traducao}</p>
            </div>
          )}

          <button type="button" onClick={guardarNoDiario} disabled={salvando} className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl text-xs flex justify-center items-center gap-2">
            {salvando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {salvando ? 'A guardar...' : 'Guardar leitura no diário'}
          </button>
        </div>
      )}
    </section>
  );
}
