# Manual do App Abate (Fechamento de Abate)

Este manual fica na pasta do app e deve ser mantido atualizado a cada mudança. Última atualização: versão 35, 06/11/2026. Atenção: hoje o app é um conjunto (`index.html` com as abas, `abate.html` = aba Abate, `embarques.html` = aba Embarque); as telas do abate ficam no `abate.html`.

## 1. O que tem nesta pasta

| Arquivo | Para que serve | Mexe? |
|---|---|---|
| `index.html` | O app inteiro (telas, cálculos, mensagem do WhatsApp, fontes). É o único arquivo que muda quando o app é atualizado. | Só trocando por uma versão nova |
| `sw.js` | Guarda o app no aparelho para abrir sem internet. O número em `VERSAO` sobe a cada atualização. | Só junto com o `index.html` |
| `manifest.webmanifest` | Nome e ícone do app quando é instalado na tela inicial. | Não |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | Ícones. | Não |
| `MANUAL.md` | Este manual. | Sempre que algo mudar |

## 2. Como os dados são guardados

- Os lançamentos ficam **somente no aparelho** (no navegador do iPhone). O app mostra "Só neste aparelho" no topo.
- Se o app for aberto em outro endereço, outro navegador ou outro aparelho, ele começa **vazio**. Os dados não passam sozinhos.
- Limpar os dados do Safari apaga os lançamentos. Por isso existe o backup.

### Backup (faça sempre antes de trocar de endereço ou de aparelho)
1. Na tela inicial do app, role até o quadro **Backup**.
2. Toque em **Salvar arquivo de backup** e mande o arquivo para o WhatsApp, iCloud ou Drive.
3. No app novo, toque em **Importar backup** e escolha o arquivo.
4. O app também guarda 1 cópia automática por dia, por 30 dias, no próprio aparelho. Em **Cópias automáticas** dá para restaurar (toque duas vezes para confirmar).

## 3. Como atualizar o app (o caminho normal)

1. Peça a mudança ao Claude, descrevendo o que quer ver na tela. Mande uma captura de tela quando ajudar.
2. O Claude altera o app e entrega o `index.html` novo (e o `sw.js` com o número de versão maior).
3. Troque os arquivos no GitHub:
   - Abra o repositório `rc-abates` no GitHub (site ou app).
   - Toque em **Add file** e depois **Upload files**.
   - Envie o `index.html` e o `sw.js` novos. Como têm o mesmo nome, o GitHub substitui os antigos.
   - Em **Commit changes**, escreva um resumo curto, por exemplo "v25 campo X", e confirme.
4. Aguarde 1 a 2 minutos (o GitHub Pages republica sozinho).
5. No iPhone, feche o app por completo e abra de novo. Na primeira abertura mostra a versão antiga e baixa a nova em segundo plano; na segunda abertura já aparece a nova. Se não mudar, abra e feche mais uma vez.

Quando o Claude tiver acesso de escrita ao repositório, ele envia direto, e os passos 3 e 4 deixam de ser seus.

## 4. Como voltar a uma versão anterior

1. No repositório, abra o `index.html` e toque em **History**.
2. Escolha a versão boa, abra o arquivo daquele momento e baixe com **Raw**.
3. Envie esse arquivo de volta com **Upload files**, ou peça ao Claude para restaurar.

Os dados dos lançamentos **não** voltam junto, porque ficam no aparelho e não no código.

## 5. Como instalar no iPhone

1. Abra o endereço do app no **Safari** (normalmente `https://rogeriocapuci-droid.github.io/rc-abates/`; confira o endereço exato em Settings > Pages do repositório).
2. Toque no botão de compartilhar e depois em **Adicionar à Tela de Início**.
3. Abra pelo ícone. Funciona sem internet.

## 6. Como pedir mudanças (exemplos)

- **Campo novo:** diga em que tela e em que bloco ele entra, em que ordem e se entra na mensagem do WhatsApp.
- **Corrigir conta:** dê um exemplo com os números que digitou e o resultado que esperava. Com o exemplo o erro se acha rápido.
- **Mudar aparência:** mande uma captura e diga o que ficou grande, pequeno ou no lugar errado.
- **Regra da mensagem:** diga qual linha entra, sai ou muda.

Depois de cada mudança, atualize a seção 9 (histórico).

## 7. Regras de cálculo usadas

**Embarque**
- Preço da @ por Boi, Vaca e Novilha, lançado no Novo embarque. Boi cruzado e marruco usam o preço do boi; vaca leiteira usa o da vaca.
- Cada tipo é calculado com o seu percentual e depois somado no grupo (nunca média de rendimento). As porcentagens começam em branco; se faltar, o fechamento avisa.
- Desconto: **Funrural (1,63%) ou Senar (0,2%)**, nunca os dois. Padrão: Funrural.

**Abate**
- **Média na fazenda** = peso na fazenda ÷ cabeças.
- **Peso esperado** = peso na fazenda × rendimento esperado. **Esperado por cabeça** = peso esperado ÷ cabeças.
- **Carcaça:** pode ser digitada como total do lote ou média por cabeça. O app reconhece se o valor digitado parece ser de outro tipo e corrige sozinho (aparece um aviso).
- **Resultado:** carcaça real − peso esperado. Positivo é **lucro** (rendeu mais que o esperado), negativo é **prejuízo**. Aparece por cabeça e no lote.
- **Partes do lote:** quando o mesmo lote tem rendimentos diferentes (por exemplo 14 a 53% e 7 a 52%), cada parte tem as suas cabeças, peso e rendimento. O esperado é a soma das partes (até 5 partes no total).
- **% Fazenda** = carcaça ÷ peso da fazenda. **% Frigorífico** = carcaça ÷ peso de entrada.
- **Precoce:** só é precoce se passar de **60%** do lote (61 de 100 é precoce, 60 não é).
- **Valor da arroba:** 1 arroba = 15 kg de carcaça. **Valor do resultado** = kg de resultado ÷ 15 × valor da arroba.
- **Regras por frigorífico** (o app reconhece pelo nome digitado no campo Frigorífico):
  - **JBS** (Nova Andradina, Naviraí e qualquer nome com "JBS"): aparecem os campos **Prazo (dias)** e **Juros prazo (% ao mês)**. O prazo padrão é 30 dias e o juros padrão é 1,87% ao mês, que o app divide por 30 para achar o desconto por dia (0,0623% ao dia).
    - **Sem marcar "Adiantar pagamento":** o gado fica a prazo. Aparece só o **Valor a prazo**, sem desconto.
    - **Marcando "Adiantar pagamento":** aparece **Dias adiantados** (de 1 até o prazo). Desconto = valor do lote × juros ao dia × dias adiantados (juros simples). **Valor adiantado** = valor do lote − desconto. Mais dias que o prazo contam como o prazo.
    - O valor do lote é o que o pecuarista recebe pelo que foi acertado: carcaça total ÷ 15 × valor da arroba.
    - O **lucro não leva esse desconto**. O lucro de todos os lotes do dia 1 ao último dia do mês é somado e pago no **dia 15 do mês seguinte**. A ficha mostra "Lucro pago em 15/mm/aaaa" e o Histórico mostra o quadro **JBS · lucro por mês**.
  - **Zanchetta:** comissão de **10%** sobre o valor do lote (aparece também o valor por animal). Se estiver marcado **Peso vivo frigorífico** em "Conferir no abate", **não há comissão** e o frigorífico desconta **1,5%** do peso total (despesas dele). Esse desconto sai do **nosso lucro** (na JBS, o desconto do adiantamento sai do pecuarista). O app mostra o desconto em kg e o **Lucro após o desconto** (em kg e em R$).
  - **Outros frigoríficos:** só aparece o campo de arroba, sem prazo, juros ou comissão.
- Todos os números usam 2 casas decimais.

## 8. O que aparece onde

- **Lista "Pecuaristas do dia":** frigorífico, pecuarista, fazenda (letra pequena), cabeças, curral, sequência, médias, situação e resultado em kg e em R$.
- **Ficha do pecuarista:** bloco 1 (informação do abate, arroba/prazo/juros, rendimento, conferir no abate), bloco 2 (peso de entrada, sequência, curral), bloco 3 (carcaça e resultado).
- **Mensagem do WhatsApp:** só lotes com peso de carcaça. Formato: título em negrito (pecuarista e quantidade), Peso Fazenda, Rendimento esperado (e as partes, se houver), Peso Frigorífico e % Fazenda, Resultado (lucro ou prejuízo), e depois Precoce e Bezerros quando existirem, com a Obs no fim. Quando o pecuarista tem mais de um lote, uma linha ———— separa os lotes. **Não leva** sequência, peso de entrada, % Frigorífico, valor da arroba, prazo, juros nem valores em reais.
- **Histórico:** todos os abates, com busca por pecuarista, frigorífico, fazenda ou data, e legendas do que falta preencher.
- **Nomes salvos:** a setinha ▾ no campo Frigorífico ou Pecuarista abre a lista A a Z de nomes já lançados.

## 9. Histórico de versões

- **v35:** lote com vaca + novilha tem **preço separado por categoria** (Fazenda e Frigorífico, um campo para cada). O valor pago ao pecuarista = peso esperado de cada categoria ÷ 15 × preço dela; a venda ao frigorífico divide a carcaça (que é única) na proporção do peso esperado de cada categoria. Vale para o romaneio e para o botão Juntar. Ao remover um lote vindo do romaneio, o romaneio fica livre para ser trazido de novo.
- **v34:** ao juntar vaca + novilha (romaneio ou botão Juntar), o preço da fazenda e o do frigorífico viram a média ponderada (pelo peso esperado e pelo peso da carcaça), em vez de usar só o preço da vaca. Lotes já juntados antes continuam com o preço antigo: corrija o preço à mão.
- **v33:** campos do bloco 2 compactos (Peso entrada 108 px, sequências 78 px, lado a lado e alinhados à esquerda); campos e links um pouco mais baixos em todo o app.
- **v32:** botão **Juntar vaca + novilha** no cabeçalho do lote (aparece quando há lote de vaca e de novilha da mesma fazenda): soma cabeças, pesos e carcaça e mantém os rendimentos como partes. Serve para lançamentos que já tinham sido trazidos separados.
- **v31:** Peso de entrada limitado a 5 dígitos e sequência a 4 dígitos; ao trazer o romaneio, fazendas com o mesmo nome viram um lote só (lote separado só quando o nome da fazenda muda), com vaca + novilha juntas.
- **v30:** vaca e novilha no mesmo lote (botões Vaca e Novilha marcados juntos; no romaneio, as fêmeas da mesma fazenda já vêm num lote só, e dá para marcar/desmarcar à mão; a mensagem diz "21 vacas e novilhas"); bloco 2 com Peso de entrada, Seq. início e Seq. fim na mesma linha; bloco 4 com preço da fazenda e do frigorífico na mesma linha; espaços entre linhas, blocos e quadros reduzidos (cerca de 20%) para rolar menos a tela.
- **v29:** bloco 1 mostra só Média na fazenda e Esperado por cabeça; "Adiantar pagamento" com letra 15% menor; campo Peso do frigorífico em destaque (fundo e borda âmbar); linha ——— separando os lotes do mesmo pecuarista na mensagem.
- **v28:** mensagem do WhatsApp no novo formato (título em negrito, blocos separados por linha em branco), sem sequência, peso de entrada e % Frigorífico.
- **v27:** Zanchetta com peso vivo: o desconto de 1,5% sai do nosso lucro e o app mostra o lucro após o desconto.
- **v26:** juros em % ao mês (1,87, dividido por 30 ao dia); prazo padrão 30 dias; regras por frigorífico (JBS: adiantamento e lucro pago dia 15 do mês seguinte; Zanchetta: comissão de 10% ou desconto de 1,5% no peso vivo); quadro de lucro por mês da JBS no Histórico.
- **v25:** "Adiantar pagamento" clicável: sem marcar o gado fica a prazo; marcando, informa os dias adiantados e calcula o desconto.
- **v24:** fazenda em letra pequena sob o nome; dados do lote menores na lista.
- **v23:** curral e sequência na lista do dia.
- **v22:** campos Prazo (dias) e Juros prazo (% ao dia) com desconto do adiantamento, na mesma linha da arroba.
- **v21:** valor da arroba e resultado em R$ (fora da mensagem).
- **v20:** setinha para abrir os nomes salvos de frigorífico e pecuarista.
- **v19:** campo Fazenda e currais na lista do dia.
- **Antes:** partes do lote com rendimentos diferentes, backup, versão instalável sem internet, histórico, conferir no abate, curral e sequência na ficha, regra do precoce e mensagem com rendimento, peso do frigorífico e resultado.

## 10. Problemas comuns

- **Não apareceu a mudança:** feche o app por completo e abra duas vezes. Se persistir, no Safari: Ajustes > Safari > Avançado > Dados de Sites > remover só o endereço do app (**faça o backup antes**, isso apaga os lançamentos).
- **Sumiram os lançamentos:** confira se abriu o mesmo endereço de antes. Se não, use a cópia automática ou o arquivo de backup (seção 2).
- **Tela em branco depois de atualizar:** suba de novo o `index.html` e o `sw.js` juntos, da mesma versão.
- **Número estranho no resultado:** confira se a carcaça está como total ou média (o app avisa quando corrige sozinho) e se o rendimento esperado está certo.

## Aba Fechamento (v32)
- Zanchetta, peso vivo na fazenda. Lançamento manual do acerto: peso morto, total líquido e descontos.
- Devolução do pecuarista = líquido do acerto − líquido combinado na fazenda.
- Desconto do frigorífico: se não marcar "Cobrar do pecuarista", fica com o comprador; se marcar, entra na devolução já sem o Funrural/Senar.
- Comissão (a confirmar): porcentagem sobre a arroba × quantidade de animais.
- Regra para prejuízo ainda não definida. Peso vivo no frigorífico e outros frigoríficos ainda não entraram.

## Aba Fechamento: Fechamentos e Financeiro (v34)

- **Fechamentos**: lista dos embarques. Ao abrir um, aparecem só os valores daquele acerto, com número do contrato, comprador, conferência com o Abate e a divisão 50/50 entre comprador e escritório.
- **Financeiro**: escolha o mês e o comprador. Mostra a parte dele em comissão, lucro e total a receber; em "Todos", mostra cada comprador e o escritório. O mês conta pela data do abate (sem abate ligado, pela data do embarque).
- A soma inclui só os acertos lançados neste aparelho.

## Simulação: peso vivo no frigorífico (v35)

Dentro do acerto, depois da divisão: mostra quanto o mesmo lote daria em peso vivo no frigorífico (peso do frigorífico menos 1,5%, menos os quilos acertados na fazenda, vezes a arroba ÷ 15, sem comissão) e a diferença para o que deu de verdade. É só comparação, não entra no Financeiro.

## Campos com símbolo e formatação (v35)

Os campos de valor, peso e porcentagem mostram R$, kg ou % e se ajustam ao sair do campo (ex.: 101668,85 vira R$ 101.668,85). A simulação mostra também o desconto médio por cabeça. O PDF não mudou.

## Tipo de venda (v36)

No Abate, **Peso vivo fazenda**, **Peso vivo frigorífico** e **Peso morto** são um ou outro. O marcado já vem no Fechamento (dá para trocar no acerto):
- Peso vivo fazenda: diferença do acerto + comissão.
- Peso vivo frigorífico: peso do frigorífico menos 1,5%, menos a fazenda, na arroba. Sem comissão.
- Peso morto: só a comissão.

Precoce e Retirar Brinco são lembretes. Com Precoce marcado, o acerto ganha um campo para o valor que veio somado no total (vai para o pecuarista).

No peso vivo frigorífico (e na simulação), "O que você perde por cabeça" soma o desconto de 1,5% e a comissão que deixa de receber, os dois em quilos (comissão em R$ ÷ arroba × 15) e em R$.

## Acerto por fazenda (v37)

Cada fazenda é lançada como vem no PDF: número do contrato, peso e valor total de cada categoria e um total líquido. A tela mostra Lucro ou Prejuízo da fazenda e a comissão; o resultado soma todas (uma fazenda compensa a outra). Sem preço no embarque, o fechamento não calcula. Comprador e escritório (50/50) aparecem só na aba Financeiro, onde o comprador pode ser informado.

No prejuízo, a comissão abate primeiro; o que sobrar, positivo ou negativo, é dividido 50/50 e entra no Financeiro.

Zanchetta: comissão fixa em 10% da arroba por animal. JBS: sem comissão.
O que é recebido do frigorífico com nota (comissão; a sobra no peso vivo no frigorífico; a diferença na JBS) aparece já sem os 18% de imposto. Para mudar a porcentagem: PCT_NOTA em fechamento.html.
No Financeiro, a comissão do comprador pode ser digitada em cada acerto (vazio = metade). O resto da comissão fica com o escritório; o lucro segue 50/50.

## Sincronização entre aparelhos (v39)
- `sync.js`, na aba Backup: login com e-mail e senha do Firebase; a senha não fica guardada.
- Cada romaneio, programação, abate e acerto é um documento; na mudança dos dois lados vale a mais recente.
- Na primeira entrada de um aparelho, o que já está na nuvem prevalece sobre o registro igual dele.
- Sumiço em massa de registros não é tratado como exclusão.

## Avisos, quadro de sequência e memória de compra (v40)
- O Histórico só avisa "Falta..." de pesos e valores (quantidade, peso da fazenda, rendimento, peso de entrada, peso do frigorífico e precoce marcado). Sequência, curral e bezerros não geram aviso.
- Aba Abate, tela do dia: quadro **Sequência e curral** no topo, ordenado pela sequência (sequência, curral, pecuarista, fazenda, quantidade).
- Histórico: ao buscar um pecuarista ou fazenda, aparece **Como foi nas compras anteriores**: por categoria, combinado x deu (%), sobrou ou faltou kg/cab e o valor em R$ quando há preço de venda. Só conta lotes com peso da fazenda, rendimento e peso do frigorífico.

## Conferência entre as abas (v41)
Uma faixa vermelha no topo ("coisas para conferir") aparece quando algo não bate. Toque para ver a lista; cada aviso tem **Ir para a aba** e **Está certo** (o aviso some e só volta se o número mudar). Os avisos não alteram nada.
- **Embarque:** peso por cabeça fora de 150 a 900 kg; rendimento fora de 40 a 62%; preço da categoria mais de 12% longe da mediana dos embarques dos últimos 60 dias (precisa de pelo menos 2 outros embarques).
- **Embarque x Abate:** abate fora do dia seguinte; frigorífico diferente; mais cabeças no abate que no embarque; faltam cabeças (só depois do dia do abate); com as cabeças iguais, peso da fazenda diferente do romaneio (mais de 0,3%) ou rendimento esperado diferente (mais de 0,5%).
- **Abate:** média por cabeça fora do normal; rendimento fora de 40 a 62%; carcaça fora de 38 a 62% do peso da fazenda; peso do frigorífico maior que o de entrada; preço de venda mais de 10% longe do praticado no frigorífico; preço de compra e venda mais de 15% diferentes.
- **Acerto (Fechamento):** peso do acerto diferente do peso do abate (mais de 0,3%); arroba do acerto (valor bruto) mais de 4% longe do preço de venda do abate.


## Importar documentos do frigorífico (v42)
Aba **Importar** (5º botão da barra). O PDF salvo do e-mail é lido no próprio aparelho (leitor de PDF guardado em `vendor/`, funciona sem internet) e nada sai dele.
- Leio: romaneio de abate da JBS, acerto da JBS, contrato da Zanchetta e acerto (relatório do pecuarista) da Zanchetta.
- A tela mostra "o que li" com a soma conferida contra o total do próprio PDF, procura onde já está lançado (data e nome do pecuarista ou fazenda) e só preenche os campos que você deixar marcados. Campo vazio vem marcado; campo já preenchido com outro valor vem desmarcado, mostrando "atual → novo".
- Romaneio JBS → Abate: peso do frigorífico e sequência início/fim de cada lote. Não mexe nas cabeças; avisa se o número difere.
- Acerto JBS e Zanchetta → Fechamento: peso e valor por categoria, líquido e (Zanchetta) número do contrato. Se a categoria está em mais de uma fazenda do embarque, não preenche; separe à mão.
- Contrato Zanchetta: só confere (programação existente, quantidade e data). Preencher a programação a partir dele é a próxima etapa.
- Não lê CPF, CNPJ nem dados bancários. A tabela de descontos por classificação do contrato é imagem e não é lida.
- `leitores.js` guarda só as regras de leitura; nenhum PDF nem dado de produtor está no repositório.
