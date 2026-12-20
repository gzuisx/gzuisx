import type { Metadata } from "next";
import Link from "next/link";
import { coupleNames, wedding } from "@/config/wedding";
import { Hibiscus } from "@/components/botanicals/botanicals";

export const metadata: Metadata = { title: `Privacidade · ${coupleNames}` };

export default function Privacidade() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-20 sm:py-28">
      <Link href="/" className="ink-link text-[0.95rem] text-ink-soft">
        Voltar ao convite
      </Link>
      <Hibiscus className="mt-10 w-14" />
      <p className="kicker mt-6 text-hibisco-deep">Política de privacidade</p>
      <h1 className="display-soft mt-3 text-5xl leading-tight">Como cuidamos dos seus dados</h1>

      <div className="mt-10 space-y-6 text-[1.05rem] leading-relaxed text-ink-soft [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-ink">
        <p>
          Este site existe apenas para organizar a {wedding.occasion.toLowerCase()} de {coupleNames}. Seguimos a Lei Geral de
          Proteção de Dados (Lei nº 13.709/2018) e coletamos somente o necessário.
        </p>

        <h2>Quais dados guardamos</h2>
        <p>
          Os nomes das pessoas convidadas (cadastrados pelos noivos), a resposta de presença de cada uma, a data e hora da resposta,
          o nome de acompanhantes informados por você e o recado opcional que você escrever. Os noivos podem guardar também um
          telefone de contato para envio do convite.
        </p>

        <h2>Para que usamos</h2>
        <p>
          Exclusivamente para controlar a lista de entrada da cerimônia e a organização da festa. Os dados não são vendidos,
          compartilhados com terceiros nem usados para publicidade.
        </p>

        <h2>Quem tem acesso</h2>
        <p>
          Somente os noivos, por uma área protegida por senha. Cada convidado vê apenas as pessoas do próprio convite — a lista
          completa nunca fica pública.
        </p>

        <h2>Segurança</h2>
        <p>
          As informações ficam em banco de dados protegido, acessado somente pelo servidor do site, com conexão criptografada.
          Não guardamos endereços de IP em texto: usamos apenas uma assinatura irreversível para bloquear tentativas
          automatizadas. Os cookies usados são estritamente necessários (sessão de confirmação e acesso dos noivos) e expiram
          sozinhos.
        </p>

        <h2>Mapa</h2>
        <p>O mapa do Google só é carregado se você tocar nele; até lá, nenhum dado é enviado ao Google.</p>

        <h2>Por quanto tempo</h2>
        <p>
          Até a conclusão da celebração. Depois disso, os noivos podem exportar a lista para guardar de lembrança e apagar os
          registros do site.
        </p>

        <h2>Seus direitos</h2>
        <p>
          Você pode pedir para ver, corrigir ou excluir seus dados a qualquer momento, falando diretamente com {coupleNames}.
        </p>
      </div>
    </main>
  );
}
