import { FISCAL_INFO } from "@/lib/company";

export function FooterFiscalInfo() {
  return (
    <div className="mt-8 border-t border-[#FBF9F5]/15 pt-6 text-[11px] leading-relaxed text-[#FBF9F5]/75">
      <h4 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C9A86A]">
        Informações Cadastrais e Fiscais
      </h4>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-semibold text-[#FBF9F5]">Identificação</p>
          <p className="mt-1">
            CNPJ: {FISCAL_INFO.cnpj}
            <br />
            Nome fantasia: {FISCAL_INFO.nomeFantasia}
            <br />
            Situação: {FISCAL_INFO.situacaoCadastral} (desde {FISCAL_INFO.dataSituacao}) · {FISCAL_INFO.motivoSituacao}
            <br />
            Abertura: {FISCAL_INFO.dataAbertura} · {FISCAL_INFO.matrizOuFilial}
            <br />
            Natureza jurídica: {FISCAL_INFO.naturezaJuridica}
            <br />
            Porte: {FISCAL_INFO.porte} · Capital social: {FISCAL_INFO.capitalSocial}
          </p>
        </div>

        <div>
          <p className="font-semibold text-[#FBF9F5]">Tributação &amp; Contato Fiscal</p>
          <p className="mt-1">
            MEI: {FISCAL_INFO.mei}
            <br />
            Simples Nacional: {FISCAL_INFO.simplesNacional} (opção em {FISCAL_INFO.opcaoSimples})
            <br />
            E-mail:{" "}
            <a href={`mailto:${FISCAL_INFO.email.toLowerCase()}`} className="underline hover:text-[#FBF9F5]">
              {FISCAL_INFO.email}
            </a>
            <br />
            Telefone / WhatsApp:{" "}
            <a href="tel:+551148170680" className="underline hover:text-[#FBF9F5]">
              {FISCAL_INFO.telefone}
            </a>
            <br />
            Última atualização: {FISCAL_INFO.ultimaAtualizacao}
          </p>
        </div>

        <div>
          <p className="font-semibold text-[#FBF9F5]">Endereço Fiscal</p>
          <p className="mt-1">
            {FISCAL_INFO.endereco.logradouro}, {FISCAL_INFO.endereco.numero}
            <br />
            {FISCAL_INFO.endereco.complemento} · {FISCAL_INFO.endereco.bairro}
            <br />
            CEP {FISCAL_INFO.endereco.cep}
            <br />
            {FISCAL_INFO.endereco.municipio} – {FISCAL_INFO.endereco.uf}
          </p>
        </div>

        <div>
          <p className="font-semibold text-[#FBF9F5]">Atividades &amp; Quadro Societário</p>
          <p className="mt-1">
            CNAE principal: {FISCAL_INFO.cnaePrincipal}
            <br />
            Secundários: {FISCAL_INFO.cnaesSecundarios.join(" · ")}
            <br />
            Quadro societário: {FISCAL_INFO.quadroSocietario.nome} ({FISCAL_INFO.quadroSocietario.qualificacao}, entrada{" "}
            {FISCAL_INFO.quadroSocietario.entrada})
          </p>
        </div>
      </div>
    </div>
  );
}
