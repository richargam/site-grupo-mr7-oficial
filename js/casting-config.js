// MR7 Casting 7 — configuração PÚBLICA do navegador.
// A "chave publicável" do Supabase é feita para ficar no site: quem protege os dados
// são as regras do banco (RLS). Nenhum segredo aqui.
export const CASTING_CONFIG = Object.freeze({
  supabaseUrl: 'https://wfwnhjpzymphftpwjqyg.supabase.co',   // projeto MR7-CASTING-7
  supabaseKey: 'sb_publishable_QbU7q_Xi4m3cR18aa2DnmA_Ex8lu4Ce',
  base: '/filmes/casting/',
});
