// Bairros e cidades da rota da Aguiar (retrato do banco em 11/12/2026).
// Usado na loja para corrigir o nome do bairro digitado e para a seção "Nossa rota".
// q = nome exatamente como está no banco (a consulta do banco ignora maiúsculas, mas não acentos).
window.LOJA_ROTA={
  bairros:[["Centro"],["América"],["Siqueira Campos"],["Santos Dumont"],["Luzia"],["Ponto Novo"],["Jabotiana"],["Farolândia"],["Orlando Dantas"],["Sol Nascente"],["Albano (Socorro)","N. Sra. do Socorro"],["Santa Maria"],["Castelo Branco"],["Inácio Barbosa"],["Augusto Franco"],["Bugio"],["Getúlio Vargas"],["São Conrado"],["Aeroporto"],["Olaria"],["18 do Forte","18 Do Forte"],["Atalaia"],["Suíça","Suíssa"],["Suíssa"],["Conjunto Médici","Conj. Médici"],["Santo Antônio"],["Novo Paraíso"],["Conjunto Veneza","Conj. Veneza"],["Conjunto Albano Franco","Conj. Albano Franco"],["Cidade Nova"],["Alagoas (Estância)","Estância"]].map(([b,q])=>({b,q:q||b})),
  cidades:[["Aracaju",180],["Itaporanga d'Ajuda",21],["N. Sra. do Socorro",18],["Lagarto",11],["Estância",6],["São Cristóvão",5],["Barra dos Coqueiros",3],["Cristinápolis",2]]
};
