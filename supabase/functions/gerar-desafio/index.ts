import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function responder(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return responder(405, { error: 'Método não permitido.' });
  const contentLength = Number(request.headers.get('Content-Length') ?? 0);
  if (contentLength > 2048) return responder(413, { error: 'Solicitação muito grande.' });

  const authorization = request.headers.get('Authorization');
  if (!authorization) return responder(401, { error: 'Autenticação obrigatória.' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const deepseekApiKey = Deno.env.get('DEEPSEEK_API_KEY');
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !deepseekApiKey) {
    console.error('Configuração da função de desafios incompleta.');
    return responder(500, { error: 'O serviço de missões não está configurado.' });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) return responder(401, { error: 'Sessão inválida.' });

    const payload = await request.json();
    const { viagemId, cidadeId, persistir } = payload ?? {};
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (typeof viagemId !== 'string' || !uuidPattern.test(viagemId)
      || typeof cidadeId !== 'string' || !uuidPattern.test(cidadeId)
      || typeof persistir !== 'boolean') {
      return responder(400, { error: 'Viagem ou cidade inválida.' });
    }

    const { data: cidade, error: cidadeError } = await supabase
      .from('cidades_roteiro')
      .select('id, viagem_id, nome_cidade, idioma_local, estilo_desafio')
      .eq('id', cidadeId)
      .eq('viagem_id', viagemId)
      .maybeSingle();

    if (cidadeError) throw cidadeError;
    if (!cidade) return responder(404, { error: 'Cidade não encontrada nesta viagem.' });

    const { data: viagem, error: viagemError } = await supabase
      .from('viagens')
      .select('pais_principal')
      .eq('id', viagemId)
      .maybeSingle();

    if (viagemError) throw viagemError;
    if (!viagem?.pais_principal) {
      return responder(400, { error: 'A viagem não tem um país de destino definido.' });
    }

    const { data: membros, error: membrosError } = await supabase
      .from('viagem_membros')
      .select('user_id')
      .eq('viagem_id', viagemId);

    if (membrosError) throw membrosError;
    if (!membros?.some((membro) => membro.user_id === userData.user.id)) {
      return responder(403, { error: 'Você não participa desta viagem.' });
    }

    const { error: rateLimitError } = await supabase.rpc('reservar_geracao_desafio', {
      p_viagem_id: viagemId,
      p_cidade_id: cidadeId,
    });
    if (rateLimitError) {
      if (rateLimitError.message.includes('Limite de gerações')) {
        return responder(429, { error: rateLimitError.message });
      }
      throw rateLimitError;
    }

    let modo: string;
    switch (cidade.estilo_desafio) {
      case 'Somente Fotos da Cidade':
        modo = 'SOMENTE_FOTOS';
        break;
      case 'Perguntas e Respostas':
        modo = 'SOMENTE_LINGUISTICA';
        break;
      case 'Desafios de Interação':
        modo = 'INTERACAO';
        break;
      case 'Todos':
        modo = 'TODAS';
        break;
      default:
        return responder(400, { error: 'O estilo de desafio desta cidade não é reconhecido.' });
    }

    const categoriasPorCompletar: Record<string, number> = {};
    if (modo === 'TODAS') {
      const { data: contagens, error: contagensError } = await supabase.rpc(
        'contar_categorias_geradas',
        { p_viagem_id: viagemId, p_cidade_id: cidadeId },
      );
      if (contagensError) throw contagensError;

      for (const linha of contagens ?? []) {
        categoriasPorCompletar[linha.categoria] = Number(linha.quantidade);
      }

      modo = (categoriasPorCompletar.FOTOGRAFICO ?? 0) <= (categoriasPorCompletar.LINGUISTICO ?? 0)
        ? 'SOMENTE_FOTOS'
        : 'SOMENTE_LINGUISTICA';
    }

    const { data: historicoDesafios, error: historicoError } = await supabase
      .from('desafios')
      .select('categoria, titulo, descricao_missao')
      .eq('cidade_id', cidadeId)
      .eq('criado_por', userData.user.id)
      .order('created_at', { ascending: false })
      .limit(12);

    if (historicoError) throw historicoError;

    const quantidadeParticipantes = membros.length;
    const descricaoGrupo = quantidadeParticipantes === 1
      ? 'uma pessoa viajando sozinha'
      : `um grupo de ${quantidadeParticipantes} pessoas`;
    const idioma = cidade.idioma_local;
    const historicoFormatado = JSON.stringify((historicoDesafios ?? []).map((desafio) => ({
      categoria: desafio.categoria,
      titulo: desafio.titulo,
      descricao: desafio.descricao_missao,
    })));
    const instrucaoVarianteFrancesa = idioma === 'Francês (Canadá)'
      ? 'Use francês canadense do Quebec (fr-CA), com vocabulário e expressões naturais do Canadá; evite formas exclusivas do francês europeu.'
      : idioma === 'Francês (França)' || idioma === 'Francês'
        ? 'Use francês da França (fr-FR), com vocabulário e expressões naturais da França.'
        : '';
    const instrucaoModo = modo === 'SOMENTE_FOTOS'
      ? 'A categoria deve ser FOTOGRAFICO. Crie uma tarefa visual que possa ser comprovada por uma foto; não peça frases ou conversas.'
      : modo === 'INTERACAO'
        ? 'A categoria deve ser LINGUISTICO. Crie uma missão de interação respeitosa e segura com alguém local, como pedir uma recomendação ou fazer uma pergunta simples no idioma. Não peça dados pessoais, compras, entrada em locais privados nem fotos ou gravações de terceiros sem consentimento. Inclua frase, tradução e pronúncia.'
        : modo === 'SOMENTE_LINGUISTICA'
          ? 'A categoria deve ser LINGUISTICO. Crie uma tarefa de idioma; inclua frase, tradução e pronúncia.'
          : 'Escolha uma das categorias, LINGUISTICO ou FOTOGRAFICO, e crie uma missão coerente com ela.';

    const prompt = `
      Destino informado pelo grupo: cidade de ${cidade.nome_cidade}, país de ${viagem.pais_principal}.
      Gere um desafio lúdico e divertido de viagem para ${descricaoGrupo} nesse destino.
      Relacione a missão à cidade e ao país informados, usando características locais ou pontos públicos conhecidos
      quando você tiver confiança de que são reais e ficam nesse destino. Se não tiver certeza, não invente nomes,
      atrações, costumes ou detalhes locais; escolha uma ideia que faça sentido para a cidade sem afirmar fatos duvidosos.
      IMPORTANTE: escreva o título, a descrição, a tradução e a pronúncia em português brasileiro natural.
      Use "você", "seu/sua" e formas comuns no Brasil; nunca use "tu", "teu/tua" nem construções do português de Portugal.
      Se for uma missão linguística, somente a frase que a pessoa deve falar fica no idioma local (${idioma}).
      As missões devem ser variadas e específicas, não repita a mesma ideia com palavras diferentes.
      Para missões fotográficas, alterne entre temas visuais diferentes (por exemplo, cores, texturas, luz e sombra,
      reflexos, formas, perspectivas e detalhes arquitetônicos). Crie uma tarefa simples e natural, que caiba em
      uma ou duas frases e possa ser feita em condições comuns, sem depender de sol, horário ou clima específicos.
      Não imponha regras técnicas de enquadramento, posições exatas, proporções, cortes nem instruções rígidas de composição;
      uma sugestão visual opcional é suficiente.
      Para missões linguísticas, varie a interação; não peça sempre uma recomendação.
      Histórico recente desta pessoa nesta cidade (não repita nem reformule estas missões):
      ${historicoFormatado}
      Não presuma que a cidade fica em uma região específica nem exija entrada paga ou acesso a locais privados.
      Não peça para fotografar pessoas sem consentimento.
      A variante canadense do francês define apenas a frase no idioma local; ela não significa que o destino seja Quebec.
      ${instrucaoVarianteFrancesa}
      Modo selecionado: ${modo}. ${instrucaoModo}
      Respeite exatamente a categoria exigida pelo modo. Use 30 pontos.
      Retorne APENAS um objeto JSON válido:
      {
        "categoria": "LINGUISTICO" ou "FOTOGRAFICO",
        "titulo": "Título curto em português brasileiro",
        "descricao_missao": "Instrução clara em português brasileiro, usando você",
        "frase_idioma_original": "Somente a frase falada no idioma local, ou null",
        "traducao_portuguese": "Tradução da frase para português brasileiro, ou null",
        "dica_pronuncia": "Dica de pronúncia explicada em português brasileiro, ou null"
      }
    `;

    const deepseekResponse = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${deepseekApiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
      }),
    });

    if (!deepseekResponse.ok) {
      console.error(`DeepSeek respondeu com status ${deepseekResponse.status}.`);
      return responder(502, { error: 'Não foi possível gerar uma missão agora.' });
    }

    const responseData = await deepseekResponse.json();
    const content = responseData.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('Resposta vazia do provedor de IA.');

    const desafio = JSON.parse(content.replace(/```json/g, '').replace(/```/g, '').trim());
    const categoriaEsperada = modo === 'SOMENTE_FOTOS'
      ? 'FOTOGRAFICO'
      : modo === 'INTERACAO' || modo === 'SOMENTE_LINGUISTICA'
        ? 'LINGUISTICO'
        : null;

    if (!['LINGUISTICO', 'FOTOGRAFICO'].includes(desafio.categoria)
      || (categoriaEsperada && desafio.categoria !== categoriaEsperada)
      || typeof desafio.titulo !== 'string' || !desafio.titulo.trim()
      || typeof desafio.descricao_missao !== 'string' || !desafio.descricao_missao.trim()) {
      throw new Error('Resposta da IA incompatível com o modo da cidade.');
    }

    if (desafio.categoria === 'LINGUISTICO'
      && (typeof desafio.frase_idioma_original !== 'string' || !desafio.frase_idioma_original.trim()
        || typeof desafio.traducao_portuguese !== 'string' || !desafio.traducao_portuguese.trim()
        || typeof desafio.dica_pronuncia !== 'string' || !desafio.dica_pronuncia.trim())) {
      throw new Error('Resposta linguística incompleta.');
    }

    if (desafio.titulo.trim().length > 120 || desafio.descricao_missao.trim().length > 2000) {
      throw new Error('Resposta da IA excede o tamanho permitido.');
    }

    const dadosDesafio = {
      cidade_id: cidadeId,
      criado_por: userData.user.id,
      categoria: desafio.categoria,
      pontos: 30,
      titulo: desafio.titulo.trim(),
      descricao_missao: desafio.descricao_missao.trim(),
      frase_idioma_original: desafio.categoria === 'LINGUISTICO' ? desafio.frase_idioma_original.trim() : null,
      traducao_portuguese: desafio.categoria === 'LINGUISTICO' ? desafio.traducao_portuguese.trim() : null,
      dica_pronuncia: desafio.categoria === 'LINGUISTICO' ? desafio.dica_pronuncia.trim() : null,
    };

    let desafioRetornado = dadosDesafio;
    if (persistir) {
      const { data: desafioSalvo, error: erroSalvar } = await supabaseAdmin
        .from('desafios')
        .insert(dadosDesafio)
        .select()
        .single();

      if (erroSalvar) throw erroSalvar;
      desafioRetornado = desafioSalvo;
    }

    return responder(200, {
      desafio: desafioRetornado,
    });
  } catch (error) {
    console.error('Erro ao gerar desafio:', error);
    return responder(500, { error: 'Não foi possível gerar uma missão agora.' });
  }
});
