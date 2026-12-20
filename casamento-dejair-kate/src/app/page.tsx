import { Countdown } from "@/components/site/countdown";
import { Details } from "@/components/site/details";
import { Footer } from "@/components/site/footer";
import { Gallery } from "@/components/site/gallery";
import { Gifts } from "@/components/site/gifts";
import { Hero } from "@/components/site/hero";
import { Invitation } from "@/components/site/invitation";
import { Music } from "@/components/site/music";
import { Nav } from "@/components/site/nav";
import { Rsvp } from "@/components/site/rsvp";
import { Story } from "@/components/site/story";
import { RevealObserver } from "@/components/ui/reveal";

export default function Home() {
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-paper focus:px-4 focus:py-2">
        Pular para o conteúdo
      </a>
      <Nav />
      <main id="conteudo">
        <Hero />
        <Countdown />
        <Invitation />
        <Story />
        <Details />
        <Gallery />
        <Rsvp />
        <Gifts cardEnabled={Boolean(process.env.INFINITEPAY_HANDLE)} />
      </main>
      <Footer />
      <Music />
      <RevealObserver />
    </>
  );
}
