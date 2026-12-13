export function formatarDatasViagem(dataInicio, dataFim) {
  if (!dataInicio || !dataFim) return 'Datas não definidas';

  const formatarData = (data) => new Date(`${data}T00:00:00Z`).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return `${formatarData(dataInicio)} – ${formatarData(dataFim)}`;
}

export function viagemEstaEncerrada(viagem, agora = new Date()) {
  if (viagem.finalizada_em) return true;
  if (!viagem.data_fim) return false;

  const partesData = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);
  const hoje = Object.fromEntries(partesData.map(({ type, value }) => [type, value]));
  const dataLocal = `${hoje.year}-${hoje.month}-${hoje.day}`;

  return viagem.data_fim < dataLocal;
}
