# TravelQuest

O TravelQuest transforma o planejamento de uma viagem em grupo em uma expedição colaborativa. Organize um roteiro por cidades, convide quem já tem uma conta, descubra desafios ligados ao idioma e ao destino, registre recordações e acompanhe a pontuação da equipe.

## Neste guia

- [Como usar](#como-usar)
- [Desenvolvimento local](#desenvolvimento-local)
- [Publicação no Cloudflare Pages](#publicação-no-cloudflare-pages)
- [Privacidade e serviços externos](#privacidade-e-serviços-externos)
- [Solução de problemas](#solução-de-problemas)
- [Configuração e segurança](#configuração-e-segurança)

## Como usar

### 1. Criar uma conta ou entrar

Cadastre-se com seu e-mail e senha ou entre com uma conta existente. Se esquecer a senha, escolha a opção de recuperação, informe o e-mail e abra o link recebido. O link deve abrir o mesmo endereço do app em que você solicitou a recuperação. Se o link abrir uma página inesperada, confira a URL de redirecionamento configurada no Supabase.

### 2. Criar uma expedição

No painel inicial, selecione **Nova Viagem** e informe:

- **Título da viagem**, para identificar a expedição no painel.
- **País principal**, usado para validar as cidades do roteiro e contextualizar os desafios.
- **Datas de partida e retorno**, que aparecem no painel. O ranking encerra automaticamente no fim da data de retorno (horário de Brasília).
- **Participantes**, usando o e-mail associado à conta TravelQuest de cada pessoa. O participante precisa se cadastrar antes de ser adicionado; isso não envia um convite por e-mail.
- **Cidades**, com nome, posição no roteiro, idioma local e estilo dos desafios.

Antes de criar a viagem, o app procura cada cidade no país informado. Confira a grafia e o país se uma cidade não for encontrada. Quem cria a expedição aparece como **Dono**; os demais entram como **Colaboradores**. A viagem e suas cidades aparecem no painel dos membros adicionados.

### 3. Abrir uma viagem e escolher uma cidade

Selecione uma expedição no painel para abrir o roteiro, a equipe e os recursos da viagem. Escolha uma cidade para abrir a etapa correspondente. A tela da expedição reúne configurações, roteiro, missão da cidade, mapa, membros, diário, scanner, ranking e conversor.

O painel **Configurações da viagem** permite ao dono revisar o idioma e o estilo dos desafios de cada cidade. Altere uma opção e pressione **Salvar configuração**. O país e a ordem do roteiro ficam visíveis, mas não podem ser alterados por esse painel. Colaboradores podem consultar essas configurações, mas não editá-las.

Os estilos de desafio disponíveis incluem:

- **Todos**: escolhe entre missões fotográficas e linguísticas para equilibrar as categorias já geradas naquela cidade. O equilíbrio é por cidade/viagem, não um histórico individual de cada participante.
- **Somente Fotos**: gera desafios visuais que precisam ser comprovados com uma foto.
- **Missões de Rua / Desafios de Interação**: gera desafios linguísticos de interação respeitosa e segura; não exige fotografar outras pessoas.

Idiomas disponíveis: francês da França, francês do Canadá, espanhol, inglês, italiano, português, alemão e japonês. A variante do idioma define a frase e a pronúncia da missão linguística, não altera o país ou a cidade da viagem.

### 4. Gerar e concluir uma missão

Na etapa selecionada, toque em **Gerar missão**. O desafio é individual: cada participante gera e conclui o seu, ainda que todos estejam na mesma cidade. Uma missão ativa fica associada a quem a gerou e pode ser recuperada ao voltar àquela cidade ou recarregar a página, desde que a versão atual da Edge Function e a migração de missões individuais estejam publicadas no Supabase.

Missões linguísticas mostram a frase no idioma selecionado, a tradução e uma dica de pronúncia; use o botão de áudio para ouvir a frase. Missões fotográficas exigem uma foto para concluir. Nas outras missões, a foto é opcional. Fotos precisam ser imagens de até 8 MiB.

Para concluir:

1. Leia e faça a atividade descrita na missão.
2. Se for uma missão fotográfica, tire uma foto ou escolha uma imagem da galeria. A mesma opção pode ser usada para anexar uma recordação opcional em outras categorias.
3. Com uma foto selecionada, você pode adicionar a localização GPS. O navegador pedirá permissão; a localização exige uma conexão segura (HTTPS) e só é guardada quando a missão é concluída.
4. Toque em **Concluir**. A missão concluída e a recordação são adicionadas ao diário, e os pontos e o ranking são atualizados.

É possível substituir a missão exibida usando **Trocar**. Cada troca custa 15 pontos do próprio participante, obtidos em missões anteriores. Confira os pontos disponíveis no cartão. A troca gera e exibe uma missão nova.

### 5. Consultar o diário e o ranking

O **Diário de Bordo** reúne missões concluídas e leituras guardadas pelo scanner. Abra um registro para ver seu texto, cidade, horário e foto. Se uma recordação tiver localização, ela também aparece no mapa de recordações. Fotos são privadas para os membros da viagem; quem enviou uma foto pode removê-la sem apagar o texto do registro. A remoção da foto não apaga a missão concluída nem seus pontos.

O **Ranking da Expedição** mostra os participantes e seus pontos. A lista é atualizada automaticamente a cada 10 segundos e pode ser atualizada manualmente. Os pontos são obtidos ao concluir desafios e podem ser usados para trocar uma missão. O dono pode finalizar a expedição antes do retorno; quando chega o fim da data de retorno, o ranking é encerrado automaticamente. Depois do encerramento, o resultado final continua visível, mas não é possível concluir ou trocar missões nem alterar a pontuação. Em caso de empate, todos os participantes com a maior pontuação são destacados.

### 6. Usar mapa, scanner e conversor

- **Lugares para visitar**: procure um lugar pelo nome, confira os resultados e selecione o correto para guardá-lo na cidade. Abra a navegação no Google Maps; quem adicionou o lugar pode removê-lo. O dono também pode adicionar um link compartilhado de uma lista do Google Maps e escolher o título que será mostrado à equipe.
- **Scanner de texto**: escolha francês ou inglês como idioma, tire uma foto ou selecione uma imagem e pressione **Extrair texto da imagem**. O OCR é processado no navegador. Revise ou edite o resultado, pressione **Traduzir para português** se quiser e use **Guardar leitura no diário** para manter o texto e, se selecionada, a imagem associada à viagem.
- **Conversor de moeda**: escolha as moedas de origem e destino, informe um valor em qualquer campo e consulte a conversão aproximada. Use as setas para inverter as moedas e o botão de atualização para buscar uma cotação recente. A cotação depende da disponibilidade do serviço externo.

### 7. Sair ou voltar ao painel

Use **As minhas viagens** para sair dos detalhes e voltar ao painel de expedições. O botão **Sair** encerra sua sessão. Os dados já salvos permanecem na viagem; rascunhos ainda não salvos, como texto no scanner ou uma foto selecionada para uma missão, não são mantidos.

## Papéis e acesso

| Papel | O que pode fazer |
|---|---|
| Dono | Acessar a viagem, participar das missões, editar idioma, estilo de desafio e link de lista do Google Maps, e finalizar a expedição antes da data de retorno. |
| Colaborador | Acessar a viagem, participar das missões e usar os recursos compartilhados; as configurações reservadas ao dono ficam somente para consulta. |

Cada participante mantém suas próprias missões ativas, pontos e fotos enviadas. Os membros da viagem podem consultar os registros compartilhados do diário e as fotos privadas da viagem. Cada participante só pode remover suas próprias fotos e seus próprios lugares salvos.

## Desenvolvimento local

### Requisitos

- Node.js e npm.
- Acesso ao projeto Supabase já configurado para o TravelQuest.

### Instalar e iniciar

No terminal, navegue até a pasta do projeto (a pasta que contém `package.json`) e execute:

```bash
npm install
```

Copie o arquivo de exemplo `.env.example` para `.env.local` na mesma pasta. No PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Edite `.env.local` e substitua os valores de exemplo pelo endereço do projeto Supabase e sua chave pública:

```dotenv
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA_SUPABASE
```

Use a URL e a chave pública (anon/publishable) do projeto. Em seguida:

```bash
npm run dev
```

Abra o endereço local mostrado pelo Vite, normalmente `http://localhost:5173`.

O servidor Vite atualiza o front-end automaticamente quando arquivos de código são alterados. Alterações em variáveis de ambiente exigem reiniciar o servidor local. Alterações em uma Edge Function não são entregues pelo Vite: a função é hospedada separadamente no Supabase e precisa de deploy próprio.

Comandos de verificação:

```bash
npm run lint
npm run build
npm run preview
```

`npm run lint` verifica problemas estáticos. `npm run build` cria a versão de produção em `dist`. `npm run preview` serve localmente a última build; execute o build antes do preview.

## Publicação no Cloudflare Workers

O front-end é estático e pode ser publicado no Cloudflare Workers como static assets; autenticação, banco de dados, fotos e geração de desafios continuam no Supabase. O arquivo `wrangler.jsonc` configura a pasta `dist/` e o fallback SPA. O deploy conectado ao GitHub publica automaticamente novas versões após atualizações na branch de produção.

1. Envie o projeto para um repositório GitHub. Um repositório privado é recomendado enquanto o projeto está em desenvolvimento. Antes do push, confira que `.env.local`, credenciais e dados privados não serão enviados.
2. No Cloudflare Dashboard, escolha **Workers & Pages → Create application → From Git repository → Continue with GitHub** e conecte `theodirk21/travelquest-app`.
3. Configure a branch de produção como `main`, o **Build command** como `npm run build` e o **Deploy command** como `npx wrangler deploy`. Mantenha a raiz padrão se o `package.json` e `wrangler.jsonc` estiverem na raiz.
4. Adicione as variáveis de build `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` nos ambientes de produção e preview, conforme necessário.
5. Inicie o deploy e abra o endereço HTTPS `*.workers.dev` fornecido pelo Cloudflare.
6. No Supabase, em **Authentication → URL Configuration**, defina o endereço publicado como **Site URL** e adicione-o à lista de **Redirect URLs**. Mantenha os endereços locais necessários para desenvolvimento.
7. Teste cadastro, login, recuperação de senha, criação de viagens, missões, fotos e diário no site publicado.

Para cada atualização, envie o código para a branch conectada e acompanhe o build em **Workers & Pages → seu projeto → Deployments**. Se um deploy falhar, abra os logs do build; confira se o comando de build é `npm run build`, se o deploy usa `npx wrangler deploy`, se o arquivo `wrangler.jsonc` está no repositório e se as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão definidas para o ambiente correto.

Os deployments de preview podem usar URLs diferentes das de produção. Para testar confirmação de e-mail e recuperação de senha em preview, a URL de redirecionamento correspondente também precisa estar permitida no Supabase. Não permita curingas amplos sem necessidade.

## Solução de problemas

| Sintoma | O que verificar |
|---|---|
| A página não abre ou mostra erro de configuração do Supabase | Confirme se `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão preenchidas no ambiente correto. Em desenvolvimento local, reinicie `npm run dev` depois de alterar `.env.local`; no Pages, inicie um novo deploy depois de alterar variáveis. |
| Cadastro, login ou recuperação não retorna ao app publicado | Confira **Authentication → URL Configuration** no Supabase. O endereço `pages.dev` da implantação deve estar cadastrado como URL permitida; confirme também a **Site URL** de produção. |
| Não consigo adicionar uma pessoa à viagem | A pessoa precisa ter criado a conta TravelQuest usando o mesmo e-mail digitado. O campo adiciona membros existentes; não envia convites nem cria contas. |
| Uma cidade não é encontrada ao criar a viagem | Confira a grafia e o país. A validação consulta Nominatim/OpenStreetMap; uma indisponibilidade temporária desse serviço também pode impedir a validação. |
| A missão some ao recarregar ou voltar à cidade | A recuperação exige a migração `20261213193000_individual_active_challenges.sql` no banco e a Edge Function `gerar-desafio` atualizada e publicada. Missões criadas antes de registrar o autor não podem ser associadas retroativamente ao participante. |
| Não consigo gerar uma missão e aparece limite atingido | O limite é de 10 tentativas por usuário em uma janela de uma hora. Tentativas com erro também podem contar; aguarde o período expirar. Reiniciar o front-end não zera esse limite. |
| A missão falha com erro do serviço | Verifique os logs da Edge Function no Supabase, a configuração do secret `DEEPSEEK_API_KEY`, a disponibilidade do provedor e o limite de tentativas. Não exponha a chave ao navegador para diagnosticar. |
| O GPS não funciona | Use o site por HTTPS, autorize a localização nas permissões do navegador e selecione uma foto antes de solicitar coordenadas. O GPS é opcional. |
| A foto não é aceita ou não carrega | Use uma imagem permitida de até 8 MiB e confirme que o bucket `fotos-viagem` está privado e configurado com as políticas de acesso do projeto. |
| OCR ou tradução não funciona | OCR reconhece francês ou inglês. Verifique a qualidade da imagem e a conexão; tradução depende do MyMemory. O texto enviado para tradução é limitado a 500 caracteres por solicitação. |

## Privacidade e serviços externos

- As imagens do diário e das missões são enviadas ao bucket privado do Supabase. Só membros autorizados da viagem podem visualizar as fotos; o app gera links temporários para exibição.
- A localização é opcional e só é solicitada quando o participante escolhe adicioná-la a uma foto de missão. Se aceita, as coordenadas são salvas no registro do diário e ficam visíveis aos membros da viagem.
- A geração de missões envia ao serviço DeepSeek instruções contendo informações como cidade, país, idioma, estilo do desafio e tamanho do grupo. Não inclua dados pessoais nos nomes de cidades ou no conteúdo de missões.
- A busca e validação de cidades e lugares usa Nominatim/OpenStreetMap. O texto digitado como consulta é enviado ao serviço para procurar resultados.
- O scanner usa Tesseract.js no navegador para reconhecer o texto da imagem. Quando a tradução é solicitada, o texto reconhecido é enviado ao MyMemory; ao salvar no diário, o texto e opcionalmente a imagem são enviados ao Supabase.
- O conversor busca cotações no serviço AwesomeAPI. Use a conversão como estimativa, não como cotação garantida para uma transação financeira.
- O mapa de recordações usa mapas do OpenStreetMap; a navegação externa abre o Google Maps.

## Configuração e segurança

O projeto Supabase usado pelo app já deve ter schema, migrações, políticas RLS, Storage e Edge Function configurados. Não recrie o banco nem reaplique migrações já executadas. Ao atualizar o app, aplique as migrações novas ainda pendentes; por exemplo, datas e encerramento do ranking exigem `20261213200500_trip_dates_and_final_ranking.sql` no Supabase antes de publicar o front-end. Os arquivos `supabase/migrations/` documentam as alterações de schema e segurança feitas ao longo do projeto.

A geração de desafios é realizada pela Edge Function `gerar-desafio`. Se o código dessa função mudar, publique a versão atualizada com a Supabase CLI:

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy gerar-desafio
```

Configure `DEEPSEEK_API_KEY` nos secrets da Edge Function no Supabase. Nunca coloque essa chave nem `SUPABASE_SERVICE_ROLE_KEY` no front-end, em variáveis `VITE_` ou no Git. Variáveis com prefixo `VITE_` são incorporadas ao bundle e podem ser lidas por visitantes; a chave pública do Supabase é destinada ao cliente, e o acesso aos dados deve permanecer protegido por RLS e políticas do Storage.

O banco limita a geração a 10 tentativas por usuário por hora; tentativas que falham também podem consumir uma tentativa. O bucket `fotos-viagem` deve permanecer privado e aceita imagens JPEG, PNG, WebP, HEIC ou HEIF até 8 MiB.

O `.gitignore` ignora arquivos `*.local`, incluindo `.env.local`. O projeto atualmente não usa um arquivo `.env`; a configuração local do front-end fica em `.env.local`. Antes de enviar alterações ao GitHub, confirme que nenhum segredo, token ou arquivo local foi incluído.

## Tecnologias

- React e Vite
- Supabase Auth, Postgres, RLS, Storage e Edge Functions
- DeepSeek para geração de desafios
- Leaflet / React Leaflet para mapas
- Tesseract.js para OCR
- Tailwind CSS

## Referências

- [Cloudflare Pages: configuração de build](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare Pages: aplicações SPA](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Supabase: URLs de redirecionamento de autenticação](https://supabase.com/docs/guides/auth/redirect-urls)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
