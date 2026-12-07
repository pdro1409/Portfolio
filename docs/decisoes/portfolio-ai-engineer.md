# Portfólio como AI Engineer

## O que foi decidido

- **Posicionamento:** o site vende AI Engineer com evidência (escala, evals, arquitetura), não com adjetivo.
  Números vêm do currículo e ficam num bloco único (`METRICS` em `src/data/content.ts`).
- **Línguas:** inglês em `/`, português em `/pt/`. `/en/` e `/en/xp/` redirecionam (301, `vercel.json`).
  Sem redirecionamento pela língua do navegador: quem tem navegador em português vê uma faixa discreta
  "Ler em português", que pode ser fechada.
- **System design do CRM:** nível conceitual. Nomes genéricos, sem nome de tabela, serviço interno,
  configuração de borda ou cliente. Autoria: "arquitetura desenhada por mim, implementada com o time".
- **RAG, redação:** a busca por conta filtra conta e estoque e usa distância exata; HNSW fica para uma
  busca global futura.
- **GitHub:** repositórios em destaque são uma lista curada no código (a descrição curada vence a da API).
  Commits recentes vêm da busca de commits restrita a repositórios públicos do próprio usuário; com
  `GITHUB_TOKEN` no build o limite é maior, mas repositório privado nunca entra. Falha da API nunca quebra
  o build.
- **Animações:** entrada do topo abaixo de 1 s e reveal ao rolar, ambos como melhoria progressiva:
  sem JS ou com `prefers-reduced-motion`, tudo aparece.
- **Agente com RAG no site:** considerado e deixado de fora; o site continua 100% estático.
- **`/xp`:** não foi redesenhado; só textos de posicionamento foram corrigidos.

## Por quê

O currículo passou a ser de AI Engineer e o site ainda dizia "full stack". O público é recrutador e
engenheiro, no Brasil e remoto para fora, e quem contrata AI Engineer confere números e arquitetura.
