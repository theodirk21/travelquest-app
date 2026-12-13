import { supabase } from './supabase';

export async function gerarDesafioIA(viagemId, cidadeId, persistir = true) {
  const { data, error } = await supabase.functions.invoke('gerar-desafio', {
    body: { viagemId, cidadeId, persistir },
  });

  if (error) {
    console.error('Erro ao gerar desafio:', error);
    let mensagem = error.message || 'Não foi possível gerar a missão. Tente novamente.';

    if (error.context instanceof Response) {
      try {
        const resposta = await error.context.clone().json();
        if (typeof resposta?.error === 'string') mensagem = resposta.error;
      } catch {
        // Keep the Functions client message when the response is not JSON.
      }
    }

    throw new Error(mensagem);
  }

  if (!data?.desafio || !['LINGUISTICO', 'FOTOGRAFICO'].includes(data.desafio.categoria)
    || typeof data.desafio.titulo !== 'string'
    || typeof data.desafio.descricao_missao !== 'string') {
    throw new Error('O serviço de missões retornou uma resposta inválida.');
  }

  return data.desafio;
}
